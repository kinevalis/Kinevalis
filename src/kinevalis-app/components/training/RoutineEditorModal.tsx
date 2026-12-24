import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  ChevronDown,
  Clock,
  Minus,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CircuitConfig,
  EffortMetric,
  ExerciseCatalogItem,
  ExerciseImageMap,
  MuscleGroup,
  RoutineExercise,
  RoutineSetTemplate,
  RunningConfig,
  ScheduledWorkout,
  SetType,
  TrainingCategory,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../../types/training';
import {
  MUSCLE_GROUPS,
  TRAINING_CATEGORIES,
  createDefaultCircuitConfig,
  createDefaultRunningConfig,
  getRunningPrescriptionText,
  getSetBadgeLabel,
  getTrainingCategoryMeta,
  nextSetType,
  normalizeTrainingCategory,
} from '../../utils/training';
import {
  blockInvalidNumericKeyDown,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import { CustomSelect } from '../ui/CustomSelect';
import { ScheduleDatePicker } from '../ui/ScheduleDatePicker';
import {
  ExercisePickerModal,
  type ExercisePickerContext,
} from './ExercisePickerModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { RunningMetricsEditor } from './RunningMetricsEditor';
import { AutoResizeTextarea } from '../ui/AutoResizeTextarea';
import {
  normalizeRunningFields,
  parseDurationToSeconds,
} from '../../utils/runningMetrics';

type PickerTarget =
  | null
  | { kind: 'add-new' }
  | { kind: 'add-forza-new' }
  | { kind: 'pick-forza'; exerciseId: string }
  | { kind: 'add-potenza-new' }
  | { kind: 'pick-potenza'; exerciseId: string }
  | { kind: 'pick-circuit-station'; exerciseId: string };

interface RoutineEditorModalProps {
  routine: WorkoutRoutine | null;
  initialScheduledDates?: string[];
  scheduledWorkouts?: ScheduledWorkout[];
  sessions?: WorkoutSessionRecord[];
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  onCancel: () => void;
  onSave: (saved: WorkoutRoutine, scheduledDates: string[]) => void;
  onAddCustomExercise: (item: ExerciseCatalogItem) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

function createRoutineExerciseForCategory(
  name: string,
  muscleGroup: MuscleGroup,
  category: TrainingCategory
): RoutineExercise {
  const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const base: RoutineExercise = {
    id: `rex_${uid}`,
    name,
    muscleGroup,
    category,
    tut: '',
    restSeconds: category === 'potenza' ? 180 : 120,
    notes: '',
    sets:
      category === 'potenza'
        ? [
            { id: `rset_${uid}_1`, type: 'working' },
            { id: `rset_${uid}_2`, type: 'working' },
            { id: `rset_${uid}_3`, type: 'working' },
            { id: `rset_${uid}_4`, type: 'working' },
          ]
        : [
            { id: `rset_${uid}_1`, type: 'working' },
            { id: `rset_${uid}_2`, type: 'working' },
            { id: `rset_${uid}_3`, type: 'working' },
          ],
  };

  if (category === 'circuit') {
    return {
      ...base,
      restSeconds: 0,
      circuitConfig: createDefaultCircuitConfig(),
    };
  }

  if (category === 'corsa') {
    return {
      ...base,
      restSeconds: 0,
      sets: [{ id: `rset_${uid}_1`, type: 'working' }],
      runningConfig: createDefaultRunningConfig(),
    };
  }

  if (category === 'potenza') {
    return {
      ...base,
      targetReps: '5',
      isBodyweight: true,
    };
  }

  return base;
}

export function RoutineEditorModal({
  routine,
  initialScheduledDates = [],
  scheduledWorkouts = [],
  sessions = [],
  customExercises,
  exerciseImages,
  onCancel,
  onSave,
  onAddCustomExercise,
  onDeleteCustomExercise,
  onSetExerciseImage,
}: RoutineEditorModalProps) {
  const [name, setName] = useState(routine?.name ?? '');
  const [exercises, setExercises] = useState<RoutineExercise[]>(
    routine?.exercises.map((ex) => ({
      ...ex,
      category: normalizeTrainingCategory(ex.category),
      sets: ex.sets.map((s) => ({ ...s })),
      ...(ex.circuitConfig
        ? {
            circuitConfig: {
              ...ex.circuitConfig,
              stations: [...ex.circuitConfig.stations],
            },
          }
        : {}),
      ...(ex.runningConfig
        ? {
            runningConfig: {
              ...ex.runningConfig,
              prescription: getRunningPrescriptionText(ex.runningConfig),
            },
          }
        : {}),
    })) ?? []
  );
  const [scheduledDates, setScheduledDates] = useState<string[]>(() =>
    Array.from(new Set(initialScheduledDates)).sort()
  );
  const [schedulePickerOpen, setSchedulePickerOpen] = useState<boolean>(
    initialScheduledDates.length > 0
  );
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleToggleScheduledDate = (isoDate: string) => {
    setScheduledDates((prev) =>
      prev.includes(isoDate)
        ? prev.filter((d) => d !== isoDate)
        : [...prev, isoDate].sort()
    );
  };

  const handlePickerSelect = (
    exName: string,
    muscleGroup: MuscleGroup,
    category: TrainingCategory = 'forza'
  ) => {
    setErrorMsg(null);
    if (!pickerTarget || pickerTarget.kind === 'add-new') {
      const created = createRoutineExerciseForCategory(
        exName,
        muscleGroup,
        normalizeTrainingCategory(category)
      );
      setExercises((prev) => [...prev, created]);
      return;
    }

    if (pickerTarget.kind === 'add-forza-new') {
      const created = createRoutineExerciseForCategory(exName, muscleGroup, 'forza');
      setExercises((prev) => [...prev, created]);
      return;
    }

    if (pickerTarget.kind === 'pick-forza') {
      updateExercise(pickerTarget.exerciseId, {
        name: exName,
        muscleGroup,
        category: 'forza',
      });
      return;
    }

    if (pickerTarget.kind === 'add-potenza-new') {
      // Allow both Potenza and Forza exercises inside a Potenza / Pliometria block
      const created = createRoutineExerciseForCategory(exName, muscleGroup, 'potenza');
      setExercises((prev) => [...prev, created]);
      return;
    }

    if (pickerTarget.kind === 'pick-potenza') {
      updateExercise(pickerTarget.exerciseId, {
        name: exName,
        muscleGroup,
        category: 'potenza',
      });
      return;
    }

    if (pickerTarget.kind === 'pick-circuit-station') {
      setExercises((prev) =>
        prev.map((item) => {
          if (item.id !== pickerTarget.exerciseId) return item;
          const current = item.circuitConfig ?? createDefaultCircuitConfig();
          const placeholderIdx = current.stations.findIndex(
            (s, idx) => s.trim() === '' || s.trim() === `Stazione ${idx + 1}`
          );
          const nextStations =
            placeholderIdx >= 0
              ? current.stations.map((s, idx) => (idx === placeholderIdx ? exName : s))
              : [...current.stations, exName];
          return {
            ...item,
            circuitConfig: {
              ...current,
              stations: nextStations,
            },
          };
        })
      );
    }
  };

  const handleQuickAddBlock = (category: TrainingCategory) => {
    setErrorMsg(null);
    if (category === 'forza') {
      setPickerTarget({ kind: 'add-forza-new' });
      return;
    }
    if (category === 'potenza') {
      setPickerTarget({ kind: 'add-potenza-new' });
      return;
    }
    const defaultsByCategory: Record<
      'circuit' | 'corsa',
      { name: string; muscle: MuscleGroup }
    > = {
      circuit: { name: 'Circuito HIIT', muscle: 'Core' },
      corsa: { name: 'Sessione Corsa', muscle: 'Quadricipiti' },
    };
    const meta = defaultsByCategory[category === 'corsa' ? 'corsa' : 'circuit'];
    setExercises((prev) => [
      ...prev,
      createRoutineExerciseForCategory(meta.name, meta.muscle, category),
    ]);
  };

  const updateExercise = (id: string, patch: Partial<RoutineExercise>) => {
    setExercises((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));
  };

  const handleCategoryChange = (ex: RoutineExercise, nextCategory: TrainingCategory) => {
    const patch: Partial<RoutineExercise> = { category: nextCategory };
    if (nextCategory === 'circuit' && !ex.circuitConfig) {
      patch.circuitConfig = createDefaultCircuitConfig();
    } else if (nextCategory === 'corsa' && !ex.runningConfig) {
      patch.runningConfig = createDefaultRunningConfig();
    } else if (nextCategory === 'potenza') {
      if (ex.restSeconds < 120) patch.restSeconds = 180;
      if (!ex.targetReps) patch.targetReps = '5';
    }
    updateExercise(ex.id, patch);
  };

  const updateCircuitConfig = (ex: RoutineExercise, patch: Partial<CircuitConfig>) => {
    const current = ex.circuitConfig ?? createDefaultCircuitConfig();
    updateExercise(ex.id, {
      circuitConfig: { ...current, ...patch },
    });
  };

  const updateRunningConfig = (ex: RoutineExercise, patch: Partial<RunningConfig>) => {
    const current = ex.runningConfig ?? createDefaultRunningConfig();
    updateExercise(ex.id, {
      runningConfig: { ...current, ...patch },
    });
  };

  const removeExercise = (id: string) => {
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    setExercises((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const addSetToExercise = (exId: string, type: SetType = 'working') => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? {
              ...ex,
              sets: [
                ...ex.sets,
                {
                  id: `rset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  type,
                  ...(ex.targetEffortMetric
                    ? { targetEffortMetric: ex.targetEffortMetric }
                    : {}),
                },
              ],
            }
          : ex
      )
    );
  };

  const updateSetInExercise = (
    exId: string,
    setId: string,
    patch: Partial<RoutineSetTemplate>
  ) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
          : ex
      )
    );
  };

  const setExactWorkingSetCount = (exId: string, targetCount: number) => {
    const clamped = Math.max(1, Math.min(20, targetCount));
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const current = [...ex.sets];
        if (current.length === clamped) return ex;
        if (current.length > clamped) {
          return { ...ex, sets: current.slice(0, clamped) };
        }
        const added = Array.from({ length: clamped - current.length }, (_, idx) => ({
          id: `rset_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'working' as SetType,
        }));
        return { ...ex, sets: [...current, ...added] };
      })
    );
  };

  const cycleSetType = (exId: string, setId: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? {
              ...ex,
              sets: ex.sets.map((s) =>
                s.id === setId ? { ...s, type: nextSetType(s.type) } : s
              ),
            }
          : ex
      )
    );
  };

  const removeSet = (exId: string, setId: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) }
          : ex
      )
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Inserisci un nome per la scheda (es. Upper A, HIIT, Corsa).');
      return;
    }
    if (exercises.length === 0) {
      setErrorMsg('Aggiungi almeno un esercizio o blocco alla scheda.');
      return;
    }

    const now = new Date().toISOString();
    const saved: WorkoutRoutine = {
      id: routine?.id ?? `rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      createdAt: routine?.createdAt ?? now,
      updatedAt: now,
      exercises: exercises.map((ex) => {
        const cat = normalizeTrainingCategory(ex.category);
        const cleanCircuit =
          cat === 'circuit'
            ? {
                rounds: Math.max(1, Number(ex.circuitConfig?.rounds) || 1),
                workSeconds: Math.max(5, Number(ex.circuitConfig?.workSeconds) || 30),
                restSeconds: Math.max(0, Number(ex.circuitConfig?.restSeconds) || 0),
                roundRestSeconds: Math.max(
                  0,
                  Number(ex.circuitConfig?.roundRestSeconds) || 0
                ),
                stations: (ex.circuitConfig?.stations ?? [])
                  .map((s) => s.trim())
                  .filter(Boolean),
              }
            : undefined;
        const cleanRunning: RunningConfig | undefined =
          cat === 'corsa'
            ? (() => {
                const norm = normalizeRunningFields(ex.runningConfig);
                const durSec = parseDurationToSeconds(norm.durationText);
                return {
                  prescription: (ex.runningConfig?.prescription ?? '').trim(),
                  ...(norm.distanceKm ? { distanceKm: norm.distanceKm } : {}),
                  ...(norm.durationText ? { durationText: norm.durationText } : {}),
                  ...(durSec ? { durationSeconds: durSec } : {}),
                  ...(norm.paceMinPerKm ? { paceMinPerKm: norm.paceMinPerKm } : {}),
                  ...(norm.avgSpeedKmh ? { avgSpeedKmh: norm.avgSpeedKmh } : {}),
                  ...(norm.avgHrBpm ? { avgHrBpm: norm.avgHrBpm } : {}),
                  ...(norm.maxHrBpm ? { maxHrBpm: norm.maxHrBpm } : {}),
                  ...(norm.elevationGainM
                    ? { elevationGainM: norm.elevationGainM }
                    : {}),
                  ...(norm.rpe ? { rpe: norm.rpe } : {}),
                };
              })()
            : undefined;

        const targetReps = ex.targetReps?.trim() || undefined;
        const targetLoad = ex.isBodyweight ? undefined : ex.targetLoad?.trim() || undefined;
        const targetEffortMetric: EffortMetric | undefined =
          cat === 'forza' ? ex.targetEffortMetric : undefined;
        const targetRpe =
          cat === 'forza' && targetEffortMetric !== 'rir'
            ? ex.targetRpe?.trim() || undefined
            : undefined;
        const targetRir =
          cat === 'forza' && targetEffortMetric === 'rir'
            ? ex.targetRir?.trim() || undefined
            : undefined;

        const cleanForzaSets: RoutineSetTemplate[] = (
          ex.sets.length > 0
            ? ex.sets
            : [{ id: `rset_${Date.now()}_fallback`, type: 'working' as SetType }]
        ).map((s) => {
          const sLoad = s.targetLoad?.trim() || undefined;
          const sReps = s.targetReps?.trim() || undefined;
          const sMetric: EffortMetric =
            s.targetEffortMetric ?? ex.targetEffortMetric ?? 'rpe';
          const sRpe = sMetric === 'rpe' ? s.targetRpe?.trim() || undefined : undefined;
          const sRir = sMetric === 'rir' ? s.targetRir?.trim() || undefined : undefined;
          return {
            id: s.id,
            type: s.type,
            ...(sLoad ? { targetLoad: sLoad } : {}),
            ...(sReps ? { targetReps: sReps } : {}),
            ...(sRpe || sRir || s.targetEffortMetric
              ? { targetEffortMetric: sMetric }
              : {}),
            ...(sRpe ? { targetRpe: sRpe } : {}),
            ...(sRir ? { targetRir: sRir } : {}),
          };
        });

        return {
          id: ex.id,
          name: ex.name.trim() || 'Esercizio',
          muscleGroup: ex.muscleGroup,
          category: cat,
          tut: cat === 'forza' ? ex.tut.trim() : '',
          restSeconds:
            cat === 'forza' || cat === 'potenza'
              ? Math.max(0, Number(ex.restSeconds) || 0)
              : 0,
          notes: ex.notes.trim(),
          sets:
            cat === 'circuit'
              ? Array.from(
                  { length: cleanCircuit?.rounds ?? 1 },
                  (_, i) => ({
                    id: ex.sets[i]?.id ?? `rset_${Date.now()}_${i}`,
                    type: 'working' as SetType,
                  })
                )
              : cat === 'corsa'
              ? [{ id: ex.sets[0]?.id ?? `rset_${Date.now()}_run`, type: 'working' as SetType }]
              : cat === 'forza'
              ? cleanForzaSets
              : ex.sets.length > 0
              ? ex.sets
              : [{ id: `rset_${Date.now()}_fallback`, type: 'working' as SetType }],
          ...(cat === 'forza' || cat === 'potenza'
            ? {
                ...(targetReps ? { targetReps } : {}),
                ...(targetLoad ? { targetLoad } : {}),
              }
            : {}),
          ...(cat === 'forza' && targetEffortMetric
            ? { targetEffortMetric }
            : {}),
          ...(cat === 'forza' && targetRpe ? { targetRpe } : {}),
          ...(cat === 'forza' && targetRir ? { targetRir } : {}),
          ...(cat === 'potenza' && ex.isBodyweight ? { isBodyweight: true } : {}),
          ...(cleanCircuit ? { circuitConfig: cleanCircuit } : {}),
          ...(cleanRunning ? { runningConfig: cleanRunning } : {}),
        };
      }),
    };

    onSave(saved, scheduledDates);
  };

  const activePickerContext: ExercisePickerContext =
    pickerTarget?.kind === 'add-forza-new' || pickerTarget?.kind === 'pick-forza'
      ? 'forza'
      : pickerTarget?.kind === 'add-potenza-new' || pickerTarget?.kind === 'pick-potenza'
      ? 'potenza'
      : pickerTarget?.kind === 'pick-circuit-station'
      ? 'circuit-station'
      : 'default';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
            {routine ? 'Modifica Scheda' : 'Nuova Scheda'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-1">
            Scegli la categoria di ogni blocco: Forza / Ipertrofia, Potenza / Pliometria, Circuit Training o Corsa.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-xs font-medium text-slate-800 dark:text-[#FFFFFF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Annulla</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-4 py-3 text-[13px] font-medium text-red-700 dark:text-[#EF4444]"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Routine Name */}
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-4">
          <label
            htmlFor="routine-name"
            className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5"
          >
            Nome della scheda
          </label>
          <input
            id="routine-name"
            type="text"
            autoFocus={!routine}
            value={name}
            onChange={(e) => {
              setErrorMsg(null);
              setName(e.target.value);
            }}
            placeholder="Es. Upper A — Forza, Circuito HIIT, Corsa Soglia"
            className="w-full h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] font-medium text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
          />
        </div>

        {/* Exercises / Blocks List */}
        <div className="space-y-3.5">
          {exercises.map((ex, idx) => {
            const cat = normalizeTrainingCategory(ex.category);
            const catMeta = getTrainingCategoryMeta(cat);
            const circuitCfg = ex.circuitConfig ?? createDefaultCircuitConfig();
            const runningCfg = ex.runningConfig ?? createDefaultRunningConfig();

            return (
              <div
                key={ex.id}
                className={`w-full min-w-0 rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none border-l-[3px] ${catMeta.borderLeftClass} overflow-hidden`}
              >
                <div className="w-full min-w-0 p-4 space-y-3.5">
                  {/* Top Row: Thumbnail (Forza/Potenza only) + Name + Category Dropdown + Order/Delete */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      {(cat === 'forza' || cat === 'potenza') && (
                        <ExerciseThumbnail
                          name={ex.name}
                          muscleGroup={ex.muscleGroup}
                          category={cat}
                          role="operator"
                          exerciseImages={exerciseImages}
                          customExercises={customExercises}
                          onSetExerciseImage={onSetExerciseImage}
                        />
                      )}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={ex.name}
                            onChange={(e) => updateExercise(ex.id, { name: e.target.value })}
                            aria-label="Nome esercizio o blocco"
                            placeholder="Nome esercizio o blocco"
                            className="sm:col-span-7 h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#F97316] px-3 text-[13px] font-semibold text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                          <CustomSelect<TrainingCategory>
                            value={cat}
                            onChange={(nextCat) => handleCategoryChange(ex, nextCat)}
                            ariaLabel="Categoria allenamento"
                            size="sm"
                            className="sm:col-span-5"
                            options={TRAINING_CATEGORIES.map((c) => ({
                              value: c.id,
                              label: c.label,
                              dotHex: c.hex,
                            }))}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none inline-flex items-center gap-1 ${catMeta.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${catMeta.dotClass}`} aria-hidden="true" />
                            <span>{catMeta.shortLabel}</span>
                          </span>
                          {(cat === 'forza' || cat === 'potenza') && (
                            <CustomSelect<MuscleGroup>
                              value={ex.muscleGroup}
                              onChange={(mg) =>
                                updateExercise(ex.id, { muscleGroup: mg })
                              }
                              ariaLabel="Gruppo muscolare"
                              size="xs"
                              minMenuWidth={150}
                              className="w-[140px]"
                              options={MUSCLE_GROUPS.map((mg) => ({
                                value: mg,
                                label: mg === 'Core' ? 'Core / Addome' : mg,
                              }))}
                            />
                          )}
                          {cat === 'forza' && (
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({ kind: 'pick-forza', exerciseId: ex.id })
                              }
                              className="min-h-7 py-1 px-2.5 rounded-md border border-orange-300 dark:border-orange-500/40 bg-orange-100/80 hover:bg-orange-100 dark:bg-orange-500/10 dark:hover:bg-orange-500/15 text-orange-800 dark:text-orange-300 text-[11px] font-semibold inline-flex items-center gap-1 leading-snug transition-colors cursor-pointer"
                            >
                              <BookOpen className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                              <span>Libreria (Forza)</span>
                            </button>
                          )}
                          {cat === 'potenza' && (
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({ kind: 'pick-potenza', exerciseId: ex.id })
                              }
                              className="min-h-7 py-1 px-2.5 rounded-md border border-purple-300 dark:border-[#A855F7]/40 bg-purple-100/80 hover:bg-purple-100 dark:bg-[#A855F7]/10 dark:hover:bg-[#A855F7]/15 text-purple-800 dark:text-[#C084FC] text-[11px] font-semibold inline-flex items-center gap-1 leading-snug transition-colors cursor-pointer"
                            >
                              <BookOpen className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                              <span>Libreria (Potenza / Forza)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 self-end sm:self-start shrink-0">
                      <button
                        type="button"
                        onClick={() => moveExercise(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Sposta su"
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveExercise(idx, 1)}
                        disabled={idx === exercises.length - 1}
                        aria-label="Sposta giù"
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(ex.id)}
                        aria-label={`Rimuovi ${ex.name}`}
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  {/* ======================================================= */}
                  {/* CATEGORY 1: FORZA / SOLLEVAMENTO PESI                   */}
                  {/* ======================================================= */}
                  {cat === 'forza' && (
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Ripetizioni
                        </label>
                        <input
                          type="text"
                          value={ex.targetReps ?? ''}
                          onChange={(e) =>
                            updateExercise(ex.id, { targetReps: e.target.value })
                          }
                          placeholder="Es. 8-10"
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Carico (kg)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          value={ex.targetLoad ?? ''}
                          onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                          onChange={(e) =>
                            updateExercise(ex.id, {
                              targetLoad: sanitizeDecimalInput(
                                e.target.value,
                                1000,
                                ex.targetLoad ?? ''
                              ),
                            })
                          }
                          placeholder="Es. 80"
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Recupero (sec)
                        </label>
                        <div className="relative flex items-center">
                          <Clock
                            className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93] absolute left-2.5 pointer-events-none"
                            strokeWidth={1.75}
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={ex.restSeconds === 0 ? '' : String(ex.restSeconds)}
                            placeholder="120"
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const digits = sanitizeIntegerInput(e.target.value);
                              updateExercise(ex.id, {
                                restSeconds: digits === '' ? 0 : parseInt(digits, 10),
                              });
                            }}
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] pl-7 pr-6 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-2 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                            s
                          </span>
                        </div>
                      </div>

                      <div className="sm:col-span-3">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                            {(ex.targetEffortMetric ?? 'rpe') === 'rir' ? 'RIR' : 'RPE'} base
                          </label>
                          <div className="inline-flex rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] p-0.5 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() =>
                                updateExercise(ex.id, { targetEffortMetric: 'rpe' })
                              }
                              className={`px-1.5 py-0.5 rounded-[4px] leading-none transition-colors cursor-pointer ${
                                (ex.targetEffortMetric ?? 'rpe') === 'rpe'
                                  ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white'
                                  : 'text-slate-600 dark:text-[#8E8E93]'
                              }`}
                            >
                              RPE
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateExercise(ex.id, { targetEffortMetric: 'rir' })
                              }
                              className={`px-1.5 py-0.5 rounded-[4px] leading-none transition-colors cursor-pointer ${
                                (ex.targetEffortMetric ?? 'rpe') === 'rir'
                                  ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white'
                                  : 'text-slate-600 dark:text-[#8E8E93]'
                              }`}
                            >
                              RIR
                            </button>
                          </div>
                        </div>
                        {(ex.targetEffortMetric ?? 'rpe') === 'rir' ? (
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={ex.targetRir ?? ''}
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) =>
                              updateExercise(ex.id, {
                                targetEffortMetric: 'rir',
                                targetRir: sanitizeIntegerInput(
                                  e.target.value,
                                  10,
                                  ex.targetRir ?? ''
                                ),
                              })
                            }
                            placeholder="Es. 2"
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                        ) : (
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={ex.targetRpe ?? ''}
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                            onChange={(e) =>
                              updateExercise(ex.id, {
                                targetEffortMetric: 'rpe',
                                targetRpe: sanitizeDecimalInput(
                                  e.target.value,
                                  10,
                                  ex.targetRpe ?? ''
                                ),
                              })
                            }
                            placeholder="Es. 8"
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                        )}
                      </div>

                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          TUT / Tempo
                        </label>
                        <input
                          type="text"
                          value={ex.tut}
                          onChange={(e) => updateExercise(ex.id, { tut: e.target.value })}
                          placeholder="3-1-1-0"
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-8">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Note tecniche
                        </label>
                        <input
                          type="text"
                          value={ex.notes}
                          onChange={(e) => updateExercise(ex.id, { notes: e.target.value })}
                          placeholder='Es. Fermo 1" al petto, gomiti a 45°'
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* ======================================================= */}
                  {/* CATEGORY 2: CIRCUIT TRAINING / HIIT                     */}
                  {/* ======================================================= */}
                  {cat === 'circuit' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                            Giri (Rounds)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={circuitCfg.rounds === 0 ? '' : String(circuitCfg.rounds)}
                            placeholder="4"
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const digits = sanitizeIntegerInput(e.target.value, 50);
                              updateCircuitConfig(ex, {
                                rounds: digits === '' ? 0 : parseInt(digits, 10),
                              });
                            }}
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#10B981] dark:focus:border-[#34D399] px-2.5 text-[12px] tabular-nums font-medium text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                            Lavoro (sec)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={
                              circuitCfg.workSeconds === 0
                                ? ''
                                : String(circuitCfg.workSeconds)
                            }
                            placeholder="40"
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const digits = sanitizeIntegerInput(e.target.value, 3600);
                              updateCircuitConfig(ex, {
                                workSeconds: digits === '' ? 0 : parseInt(digits, 10),
                              });
                            }}
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#10B981] dark:focus:border-[#34D399] px-2.5 text-[12px] tabular-nums font-medium text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                            Recupero (sec)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={
                              circuitCfg.restSeconds === 0
                                ? ''
                                : String(circuitCfg.restSeconds)
                            }
                            placeholder="20"
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const digits = sanitizeIntegerInput(e.target.value, 3600);
                              updateCircuitConfig(ex, {
                                restSeconds: digits === '' ? 0 : parseInt(digits, 10),
                              });
                            }}
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#10B981] dark:focus:border-[#34D399] px-2.5 text-[12px] tabular-nums font-medium text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                            Pausa tra giri (sec)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={
                              circuitCfg.roundRestSeconds === 0
                                ? ''
                                : String(circuitCfg.roundRestSeconds)
                            }
                            placeholder="90"
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const digits = sanitizeIntegerInput(e.target.value, 3600);
                              updateCircuitConfig(ex, {
                                roundRestSeconds: digits === '' ? 0 : parseInt(digits, 10),
                              });
                            }}
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#10B981] dark:focus:border-[#34D399] px-2.5 text-[12px] tabular-nums font-medium text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Circuit Stations List */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                            Stazioni / esercizi nel circuito ({circuitCfg.stations.length})
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({
                                  kind: 'pick-circuit-station',
                                  exerciseId: ex.id,
                                })
                              }
                              className="h-7 px-2.5 rounded-lg border border-emerald-300 dark:border-[#10B981]/40 bg-emerald-100/80 hover:bg-emerald-100 dark:bg-[#10B981]/10 dark:hover:bg-[#10B981]/15 text-emerald-800 dark:text-[#34D399] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <BookOpen className="w-3 h-3" strokeWidth={1.75} />
                              <span>Da Libreria</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCircuitConfig(ex, {
                                  stations: [
                                    ...circuitCfg.stations,
                                    `Stazione ${circuitCfg.stations.length + 1}`,
                                  ],
                                })
                              }
                              className="h-7 px-2.5 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" strokeWidth={2} />
                              <span>Stazione</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          {circuitCfg.stations.map((station, sIdx) => (
                            <div key={sIdx} className="flex items-center gap-2">
                              <span className="w-5 text-center text-[11px] font-semibold tabular-nums text-slate-600 dark:text-[#8E8E93]">
                                {sIdx + 1}.
                              </span>
                              <input
                                type="text"
                                value={station}
                                onChange={(e) => {
                                  const nextStations = [...circuitCfg.stations];
                                  nextStations[sIdx] = e.target.value;
                                  updateCircuitConfig(ex, { stations: nextStations });
                                }}
                                placeholder="Es. Burpees, Kettlebell Swing, Mountain Climbers"
                                className="flex-1 h-8 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-2.5 text-[12px] text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#10B981] dark:focus:ring-[#34D399]"
                              />
                              {circuitCfg.stations.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextStations = circuitCfg.stations.filter(
                                      (_, i) => i !== sIdx
                                    );
                                    updateCircuitConfig(ex, { stations: nextStations });
                                  }}
                                  aria-label={`Rimuovi stazione ${sIdx + 1}`}
                                  className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Note tecniche
                        </label>
                        <input
                          type="text"
                          value={ex.notes}
                          onChange={(e) => updateExercise(ex.id, { notes: e.target.value })}
                          placeholder="Es. Ritmo costante su tutte le stazioni"
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-2.5 text-[12px] text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* ======================================================= */}
                  {/* CATEGORY 3: CORSA / ENDURANCE (FREE-TEXT PRESCRIPTION)  */}
                  {/* ======================================================= */}
                  {cat === 'corsa' && (
                    <div className="w-full min-w-0 space-y-3 overflow-x-hidden">
                      <div className="w-full min-w-0 space-y-1.5">
                        <label
                          htmlFor={`run-prescription-${ex.id}`}
                          className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]"
                        >
                          Prescrizione della seduta di corsa
                        </label>
                        <AutoResizeTextarea
                          id={`run-prescription-${ex.id}`}
                          minRows={4}
                          minHeightPx={108}
                          value={runningCfg.prescription ?? ''}
                          onChange={(e) =>
                            updateRunningConfig(ex, { prescription: e.target.value })
                          }
                          placeholder={`Es. "Corsa continua in Z3, 60% HRmax" oppure "10' riscaldamento Z1 + 6x1000m in Z4 rec. 2' jogging + 5' defaticamento"`}
                          className="block rounded-xl bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#059669] dark:focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 p-3 text-[13px] leading-relaxed text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="w-full min-w-0 pt-2 border-t border-slate-200/80 dark:border-[#222225] space-y-2">
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-[#10B981]">
                          Target strutturati Corsa (calcolo automatico passo / velocità / durata)
                        </div>
                        <RunningMetricsEditor
                          mode="target"
                          compact
                          value={normalizeRunningFields(runningCfg)}
                          onChange={(nextMetrics) => {
                            const durSec = parseDurationToSeconds(nextMetrics.durationText);
                            updateRunningConfig(ex, {
                              distanceKm: nextMetrics.distanceKm,
                              durationText: nextMetrics.durationText,
                              durationSeconds: durSec ?? undefined,
                              paceMinPerKm: nextMetrics.paceMinPerKm,
                              avgSpeedKmh: nextMetrics.avgSpeedKmh,
                              avgHrBpm: nextMetrics.avgHrBpm,
                              maxHrBpm: nextMetrics.maxHrBpm,
                              elevationGainM: nextMetrics.elevationGainM,
                              rpe: nextMetrics.rpe,
                            });
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* ======================================================= */}
                  {/* CATEGORY 4: POTENZA / PLIOMETRIA                        */}
                  {/* ======================================================= */}
                  {cat === 'potenza' && (
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Serie
                        </label>
                        <div className="h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-1.5 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setExactWorkingSetCount(ex.id, ex.sets.length - 1)}
                            disabled={ex.sets.length <= 1}
                            aria-label="Riduci serie"
                            className="h-7 w-7 rounded-md text-slate-800 dark:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" strokeWidth={2} />
                          </button>
                          <span className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white">
                            {ex.sets.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => setExactWorkingSetCount(ex.id, ex.sets.length + 1)}
                            aria-label="Aumenta serie"
                            className="h-7 w-7 rounded-md text-slate-800 dark:text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Ripetizioni esplosive
                        </label>
                        <input
                          type="text"
                          value={ex.targetReps ?? ''}
                          onChange={(e) =>
                            updateExercise(ex.id, { targetReps: e.target.value })
                          }
                          placeholder="Es. 5"
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-2.5 text-[12px] tabular-nums font-medium text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Carico
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateExercise(ex.id, {
                                isBodyweight: !ex.isBodyweight,
                                ...(ex.isBodyweight ? {} : { targetLoad: '' }),
                              })
                            }
                            className={`h-9 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              ex.isBodyweight
                                ? 'bg-[#A855F7] text-white'
                                : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93]'
                            }`}
                          >
                            Corpo libero
                          </button>
                          {!ex.isBodyweight && (
                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              value={ex.targetLoad ?? ''}
                              onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                              onChange={(e) =>
                                updateExercise(ex.id, {
                                  targetLoad: sanitizeDecimalInput(
                                    e.target.value,
                                    500,
                                    ex.targetLoad ?? ''
                                  ),
                                })
                              }
                              placeholder="kg"
                              className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-2.5 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                            />
                          )}
                        </div>
                      </div>

                      <div className="col-span-2 sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Recupero completo (sec)
                        </label>
                        <div className="relative flex items-center">
                          <Clock
                            className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93] absolute left-2.5 pointer-events-none"
                            strokeWidth={1.75}
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={ex.restSeconds === 0 ? '' : String(ex.restSeconds)}
                            placeholder="180"
                            onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                            onChange={(e) => {
                              const digits = sanitizeIntegerInput(e.target.value);
                              updateExercise(ex.id, {
                                restSeconds: digits === '' ? 0 : parseInt(digits, 10),
                              });
                            }}
                            className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] pl-7 pr-6 text-[12px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-2 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                            s
                          </span>
                        </div>
                      </div>

                      <div className="col-span-2 sm:col-span-12">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                          Note tecniche
                        </label>
                        <input
                          type="text"
                          value={ex.notes}
                          onChange={(e) => updateExercise(ex.id, { notes: e.target.value })}
                          placeholder="Es. Massima intenzione esplosiva, atterraggio controllato"
                          className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-2.5 text-[12px] text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Pre-configured Sets (Warmup / Working / Failure) — Forza Only */}
                {cat === 'forza' && (
                  <div className="px-4 py-3 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                        Serie ({ex.sets.length}) — tocca il badge per cambiare W / Allenante / F
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => addSetToExercise(ex.id, 'warmup')}
                          className="h-7 px-2.5 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-amber-600 dark:text-amber-400 text-[11px] font-semibold cursor-pointer"
                        >
                          + Risc. (W)
                        </button>
                        <button
                          type="button"
                          onClick={() => addSetToExercise(ex.id, 'working')}
                          className="h-7 px-2.5 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[11px] font-semibold cursor-pointer"
                        >
                          + Allenante
                        </button>
                        <button
                          type="button"
                          onClick={() => addSetToExercise(ex.id, 'failure')}
                          className="h-7 px-2.5 rounded-lg bg-[#DC2626]/10 dark:bg-[#EF4444]/15 text-red-700 dark:text-[#EF4444] text-[11px] font-semibold cursor-pointer"
                        >
                          + Cedimento (F)
                        </button>
                      </div>
                    </div>

                    {/* Per-Set Target Table (All fields active on W, Working, and F) */}
                    <div className="rounded-lg border border-slate-200/90 dark:border-[#222225] overflow-hidden">
                      <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)_28px] sm:grid-cols-[54px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_32px] gap-1.5 px-2 py-1.5 bg-slate-100/75 dark:bg-[#18181B] border-b border-slate-200/90 dark:border-[#222225] text-[10px] font-semibold text-slate-600 dark:text-[#8E8E93] text-center items-center">
                        <span>Set</span>
                        <span>Carico (kg)</span>
                        <span>Ripetizioni</span>
                        <span>RPE / RIR</span>
                        <span className="sr-only">Azioni</span>
                      </div>

                      <div className="divide-y divide-slate-200/80 dark:divide-[#222225]/70">
                        {ex.sets.map((setItem, sIdx) => {
                          const badge = getSetBadgeLabel(ex.sets, sIdx);
                          const setMetric: EffortMetric =
                            setItem.targetEffortMetric ?? ex.targetEffortMetric ?? 'rpe';
                          const badgeClasses =
                            setItem.type === 'warmup'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                              : setItem.type === 'failure'
                              ? 'bg-[#DC2626]/12 dark:bg-[#EF4444]/15 text-red-700 dark:text-[#EF4444] border border-[#DC2626]/30 dark:border-[#EF4444]/30'
                              : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] border border-transparent';

                          return (
                            <div
                              key={setItem.id}
                              className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)_28px] sm:grid-cols-[54px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_32px] gap-1.5 px-2 py-1.5 items-center bg-white dark:bg-[#111113]"
                            >
                              {/* Set Type Badge (Cycles W -> Working -> F while keeping targets) */}
                              <button
                                type="button"
                                onClick={() => cycleSetType(ex.id, setItem.id)}
                                title={
                                  setItem.type === 'warmup'
                                    ? 'Riscaldamento (W) — tocca per cambiare tipo'
                                    : setItem.type === 'failure'
                                    ? 'Cedimento (F) — tocca per cambiare tipo'
                                    : 'Serie allenante — tocca per cambiare tipo'
                                }
                                className={`h-8 w-full rounded-md text-[12px] font-semibold tabular-nums flex items-center justify-center transition-colors cursor-pointer ${badgeClasses}`}
                              >
                                {badge}
                              </button>

                              {/* Target Load (kg) — Always active for W, Working, F */}
                              <input
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                aria-label={`Carico kg serie ${badge}`}
                                value={setItem.targetLoad ?? ''}
                                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                onChange={(e) =>
                                  updateSetInExercise(ex.id, setItem.id, {
                                    targetLoad: sanitizeDecimalInput(
                                      e.target.value,
                                      1000,
                                      setItem.targetLoad ?? ''
                                    ),
                                  })
                                }
                                placeholder={ex.targetLoad || 'kg'}
                                className="h-8 w-full min-w-0 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-1.5 text-center text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                              />

                              {/* Target Reps — Always active for W, Working, F */}
                              <input
                                type="text"
                                autoComplete="off"
                                aria-label={`Ripetizioni serie ${badge}`}
                                value={setItem.targetReps ?? ''}
                                onChange={(e) =>
                                  updateSetInExercise(ex.id, setItem.id, {
                                    targetReps: e.target.value,
                                  })
                                }
                                placeholder={ex.targetReps || 'Rip'}
                                className="h-8 w-full min-w-0 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-1.5 text-center text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                              />

                              {/* Target RPE / RIR + Metric Toggle — Always active for W, Working, F */}
                              <div className="flex items-center gap-1 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSetInExercise(ex.id, setItem.id, {
                                      targetEffortMetric:
                                        setMetric === 'rpe' ? 'rir' : 'rpe',
                                    })
                                  }
                                  title="Tocca per alternare tra RPE e RIR"
                                  className="h-8 px-1.5 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-[10px] font-semibold text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white shrink-0 transition-colors cursor-pointer"
                                >
                                  {setMetric === 'rpe' ? 'RPE' : 'RIR'}
                                </button>
                                {setMetric === 'rpe' ? (
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    aria-label={`RPE serie ${badge}`}
                                    value={setItem.targetRpe ?? ''}
                                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                    onChange={(e) =>
                                      updateSetInExercise(ex.id, setItem.id, {
                                        targetEffortMetric: 'rpe',
                                        targetRpe: sanitizeDecimalInput(
                                          e.target.value,
                                          10,
                                          setItem.targetRpe ?? ''
                                        ),
                                      })
                                    }
                                    placeholder={
                                      ex.targetRpe ||
                                      (setItem.type === 'failure' ? '10' : '—')
                                    }
                                    className="h-8 w-full min-w-0 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-1 text-center text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    aria-label={`RIR serie ${badge}`}
                                    value={setItem.targetRir ?? ''}
                                    onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                                    onChange={(e) =>
                                      updateSetInExercise(ex.id, setItem.id, {
                                        targetEffortMetric: 'rir',
                                        targetRir: sanitizeIntegerInput(
                                          e.target.value,
                                          10,
                                          setItem.targetRir ?? ''
                                        ),
                                      })
                                    }
                                    placeholder={
                                      ex.targetRir ||
                                      (setItem.type === 'failure' ? '0' : '—')
                                    }
                                    className="h-8 w-full min-w-0 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-slate-800 px-1 text-center text-[12px] font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                                  />
                                )}
                              </div>

                              {/* Remove Set */}
                              <div className="flex items-center justify-center">
                                {ex.sets.length > 1 ? (
                                  <button
                                    type="button"
                                    onClick={() => removeSet(ex.id, setItem.id)}
                                    aria-label={`Rimuovi serie ${badge}`}
                                    className="h-7 w-7 rounded-md text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  </button>
                                ) : (
                                  <span className="w-7" aria-hidden="true" />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Quick Discipline Block Triggers (4 Colored Categories on Top) + Full-Width Library Button Below */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {TRAINING_CATEGORIES.map((meta) => (
              <button
                key={meta.id}
                type="button"
                onClick={() => handleQuickAddBlock(meta.id)}
                className={`h-8.5 px-3 rounded-lg border text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors hover:brightness-[0.97] dark:hover:brightness-110 cursor-pointer ${meta.cardClass} text-slate-800 dark:text-[#FFFFFF]`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} aria-hidden="true" />
                <Plus className="w-3 h-3 shrink-0" strokeWidth={2.25} />
                <span>{meta.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'add-new' })}
            className="w-full h-11 rounded-xl border border-dashed border-slate-200/90 dark:border-[#222225] hover:border-[#F97316] bg-white dark:bg-[#111113] text-[13px] font-medium text-slate-800 dark:text-[#FFFFFF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>Aggiungi dalla Libreria Esercizi</span>
          </button>
        </div>

        {/* Optional Calendar Scheduling Section */}
        {(() => {
          const primaryCatMeta = getTrainingCategoryMeta(exercises[0]?.category);
          return (
            <div className={`rounded-xl border overflow-hidden ${primaryCatMeta.cardClass}`}>
              <button
                type="button"
                onClick={() => setSchedulePickerOpen((prev) => !prev)}
                aria-expanded={schedulePickerOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar
                    className="w-4 h-4 shrink-0"
                    style={{ color: primaryCatMeta.hex }}
                    strokeWidth={1.75}
                  />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-800 dark:text-white leading-snug">
                      Programma nel calendario
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                      {scheduledDates.length === 0
                        ? 'Opzionale · Associa questa scheda a una o più date'
                        : `${scheduledDates.length} ${
                            scheduledDates.length === 1 ? 'data programmata' : 'date programmate'
                          }`}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  strokeWidth={1.75}
                  className={`w-4 h-4 text-slate-600 dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
                    schedulePickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {schedulePickerOpen && (
                <div className="px-3.5 pb-3.5">
                  <ScheduleDatePicker
                    selectedDates={scheduledDates}
                    accentHex={primaryCatMeta.hex}
                    currentRoutineId={routine?.id ?? null}
                    scheduledWorkouts={scheduledWorkouts}
                    sessions={sessions}
                    onToggleDate={handleToggleScheduledDate}
                    title="Tocca i giorni in cui programmare questa scheda"
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* Save Routine CTA */}
        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[13px] font-medium cursor-pointer"
          >
            Annulla
          </button>
          <button
            type="submit"
            className="h-10 px-5 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" strokeWidth={1.75} />
            <span>{routine ? 'Salva Modifiche' : 'Salva Scheda'}</span>
          </button>
        </div>
      </form>

      <ExercisePickerModal
        open={Boolean(pickerTarget)}
        pickerContext={activePickerContext}
        role="operator"
        customExercises={customExercises}
        exerciseImages={exerciseImages}
        onClose={() => setPickerTarget(null)}
        onSelectExercise={handlePickerSelect}
        onAddCustomExercise={onAddCustomExercise}
        onDeleteCustomExercise={onDeleteCustomExercise}
        onSetExerciseImage={onSetExerciseImage}
      />
    </div>
  );
}
