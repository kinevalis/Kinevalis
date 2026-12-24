import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  ChevronDown,
  Clock,
  Copy,
  Dumbbell,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { AppRole } from '../../types/anthropometry';
import type {
  ExerciseCatalogItem,
  ExerciseImageMap,
  ScheduledWorkout,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../../types/training';
import { formatItalianDate, getTodayIsoDate } from '../../utils/calculations';
import {
  formatExerciseDisciplineSummary,
  formatSetTargetSummary,
  getRoutineCategories,
  getRoutinePrimaryCategory,
  getRunningPrescriptionText,
  getSetBadgeLabel,
  getTrainingCategoryMeta,
  hasAnyExplicitSetTargets,
  normalizeTrainingCategory,
} from '../../utils/training';
import { ScheduleDatePicker } from '../ui/ScheduleDatePicker';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { RoutineEditorModal } from './RoutineEditorModal';
import { buildRunningMetricChips } from '../../utils/runningMetrics';

interface RoutinesSubTabProps {
  role: AppRole;
  allowStartSession?: boolean;
  routines: WorkoutRoutine[];
  scheduledWorkouts: ScheduledWorkout[];
  sessions: WorkoutSessionRecord[];
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  hasActiveWorkout: boolean;
  onStartFromRoutine: (routine: WorkoutRoutine) => void;
  onStartFreeWorkout: () => void;
  onResumeActiveWorkout: () => void;
  onSaveRoutine: (routine: WorkoutRoutine, scheduledDates?: string[]) => void;
  onToggleRoutineDate: (routine: WorkoutRoutine, dateIso: string) => void;
  onDuplicateRoutine: (routine: WorkoutRoutine) => void;
  onDeleteRoutine: (routineId: string) => void;
  onAddCustomExercise: (item: ExerciseCatalogItem) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

export function RoutinesSubTab({
  role,
  allowStartSession,
  routines,
  scheduledWorkouts,
  sessions,
  customExercises,
  exerciseImages,
  hasActiveWorkout,
  onStartFromRoutine,
  onStartFreeWorkout,
  onResumeActiveWorkout,
  onSaveRoutine,
  onToggleRoutineDate,
  onDuplicateRoutine,
  onDeleteRoutine,
  onAddCustomExercise,
  onDeleteCustomExercise,
  onSetExerciseImage,
}: RoutinesSubTabProps) {
  const isClient = role === 'client';
  const canStartSession = allowStartSession ?? isClient;
  const todayIso = getTodayIsoDate();
  const [editorState, setEditorState] = useState<{
    open: boolean;
    routine: WorkoutRoutine | null;
  }>({ open: false, routine: null });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedRoutineIds, setExpandedRoutineIds] = useState<Record<string, boolean>>({});
  const [schedulingRoutineId, setSchedulingRoutineId] = useState<string | null>(null);
  const [pendingStart, setPendingStart] = useState<
    { kind: 'free' } | { kind: 'routine'; routine: WorkoutRoutine } | null
  >(null);

  if (!isClient && editorState.open) {
    const initialDates = editorState.routine
      ? scheduledWorkouts
          .filter((sw) => sw.workoutId === editorState.routine!.id && !sw.completed)
          .map((sw) => sw.date)
      : [];
    return (
      <RoutineEditorModal
        routine={editorState.routine}
        initialScheduledDates={initialDates}
        scheduledWorkouts={scheduledWorkouts}
        sessions={sessions}
        customExercises={customExercises}
        exerciseImages={exerciseImages}
        onCancel={() => setEditorState({ open: false, routine: null })}
        onSave={(saved, scheduledDates) => {
          onSaveRoutine(saved, scheduledDates);
          setEditorState({ open: false, routine: null });
        }}
        onAddCustomExercise={onAddCustomExercise}
        onDeleteCustomExercise={onDeleteCustomExercise}
        onSetExerciseImage={onSetExerciseImage}
      />
    );
  }

  const toggleRoutineExpand = (routineId: string) => {
    setExpandedRoutineIds((prev) => ({
      ...prev,
      [routineId]: !prev[routineId],
    }));
  };

  const requestStartRoutine = (routine: WorkoutRoutine) => {
    if (!canStartSession) return;
    if (hasActiveWorkout) {
      setPendingStart({ kind: 'routine', routine });
    } else {
      onStartFromRoutine(routine);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Primary Action Bar: New Routine + Exercise Library (Operator Only) */}
      {!isClient && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditorState({ open: true, routine: null })}
            className="flex-1 h-10 sm:h-11 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white font-semibold text-[13px] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Nuova Scheda</span>
          </button>

          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="h-10 sm:h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] text-slate-800 dark:text-white font-medium text-[12px] sm:text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-slate-600 dark:text-[#8E8E93] shrink-0" strokeWidth={1.75} />
            <span>Libreria esercizi</span>
          </button>
        </div>
      )}

      {/* Warning Banner when starting a new session while one is already running */}
      {canStartSession && pendingStart && (
        <div
          role="alert"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#EA580C]/45 dark:border-[#F97316]/45 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-[12px] text-slate-800 dark:text-[#FFFFFF]">
            Hai già una <strong>Sessione Live</strong> in corso. Vuoi sostituirla con questa nuova
            sessione o riprendere quella attiva?
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPendingStart(null);
                onResumeActiveWorkout();
              }}
              className="h-8 px-3 rounded-[8px] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-800 dark:text-[#FFFFFF] cursor-pointer"
            >
              Riprendi attiva
            </button>
            <button
              type="button"
              onClick={() => {
                if (pendingStart.kind === 'free') {
                  onStartFreeWorkout();
                } else {
                  onStartFromRoutine(pendingStart.routine);
                }
                setPendingStart(null);
              }}
              className="h-8 px-3 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] text-white text-[12px] font-semibold cursor-pointer"
            >
              Avvia nuova
            </button>
          </div>
        </div>
      )}

      {/* Routines List (Compact Cards with Closed-by-Default Exercise Accordion) */}
      {routines.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-5 py-10 text-center max-w-lg mx-auto">
          <Dumbbell
            className="w-6 h-6 text-slate-600 dark:text-[#8E8E93] mx-auto mb-3"
            strokeWidth={1.75}
          />
          <h2 className="text-[15px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
            {isClient ? 'Nessuna scheda assegnata' : 'Nessuna scheda salvata'}
          </h2>
          <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-1.5 max-w-xs mx-auto leading-relaxed">
            {isClient
              ? "Nessuna scheda assegnata dall'Operatore. Le schede preparate compariranno automaticamente qui."
              : canStartSession
              ? 'Crea una scheda di allenamento (es. Upper A, Lower B) da avviare subito in Sessione Live.'
              : 'Crea una scheda di allenamento (es. Upper A, Lower B) da assegnare al cliente.'}
          </p>
          {!isClient && (
            <button
              type="button"
              onClick={() => setEditorState({ open: true, routine: null })}
              className="mt-5 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white font-semibold text-[13px] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>Crea Prima Scheda</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
          {routines.map((routine) => {
            const primaryCategory = getRoutinePrimaryCategory(routine);
            const primaryMeta = getTrainingCategoryMeta(primaryCategory);
            const routineCategories = getRoutineCategories(routine);
            const hasOnlyStrength =
              routineCategories.length === 1 && routineCategories[0] === 'forza';
            const workingSetCount = routine.exercises.reduce((acc, ex) => {
              const cat = normalizeTrainingCategory(ex.category);
              if (cat === 'forza' || cat === 'potenza' || cat === 'mobilita') {
                return acc + ex.sets.filter((s) => s.type !== 'warmup').length;
              }
              return acc;
            }, 0);
            const routineScheduledDates = scheduledWorkouts
              .filter((sw) => sw.workoutId === routine.id && !sw.completed)
              .map((sw) => sw.date)
              .sort();
            const upcomingDates = routineScheduledDates.filter((d) => d >= todayIso);
            const isConfirming = confirmDeleteId === routine.id;
            const isExpanded = Boolean(expandedRoutineIds[routine.id]);
            const isScheduling = schedulingRoutineId === routine.id;

            return (
              <article
                key={routine.id}
                className={`rounded-xl border overflow-hidden transition-colors ${primaryMeta.cardClass}`}
              >
                {/* Routine Header */}
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                      {routine.name}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-[#8E8E93] tabular-nums leading-relaxed">
                      <span>
                        {routine.exercises.length}{' '}
                        {routine.exercises.length === 1 ? 'blocco' : 'blocchi'}
                        {hasOnlyStrength ? ` · ${workingSetCount} serie allenanti` : ''}
                      </span>
                      {routineCategories.map((catId) => {
                        const meta = getTrainingCategoryMeta(catId);
                        return (
                          <span
                            key={catId}
                            className={`rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                              aria-hidden="true"
                            />
                            <span>{meta.shortLabel}</span>
                          </span>
                        );
                      })}
                    </div>

                    {upcomingDates.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#A1A1AA]">
                          <Calendar className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                          <span>In calendario:</span>
                        </span>
                        {upcomingDates.slice(0, 3).map((iso) => (
                          <span
                            key={iso}
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none whitespace-nowrap ${primaryMeta.badgeClass}`}
                          >
                            {iso === todayIso ? 'Oggi' : formatItalianDate(iso)}
                          </span>
                        ))}
                        {upcomingDates.length > 3 && (
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-[#A1A1AA]">
                            +{upcomingDates.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {!isClient && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSchedulingRoutineId(isScheduling ? null : routine.id)
                        }
                        aria-expanded={isScheduling}
                        aria-label={`Programma scheda ${routine.name} nel calendario`}
                        title="Programma nel calendario"
                        className={`h-8 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isScheduling
                            ? primaryMeta.buttonClass
                            : 'bg-white/75 dark:bg-[#111113]/80 border border-slate-200/90 dark:border-[#2C2C2E] text-slate-800 dark:text-white hover:bg-white dark:hover:bg-[#1C1C1E]'
                        }`}
                      >
                        <CalendarPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="hidden sm:inline">Programma</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditorState({ open: true, routine })}
                        aria-label={`Modifica scheda ${routine.name}`}
                        title="Modifica"
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateRoutine(routine)}
                        aria-label={`Duplica scheda ${routine.name}`}
                        title="Duplica"
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Copy className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId(isConfirming ? null : routine.id)
                        }
                        aria-label={`Elimina scheda ${routine.name}`}
                        title="Elimina"
                        className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Quick Calendar Scheduler (Operator Only) */}
                {!isClient && isScheduling && (
                  <div className="px-3.5 pb-3.5">
                    <ScheduleDatePicker
                      selectedDates={routineScheduledDates}
                      accentHex={primaryMeta.hex}
                      currentRoutineId={routine.id}
                      scheduledWorkouts={scheduledWorkouts}
                      sessions={sessions}
                      onToggleDate={(dateIso) => onToggleRoutineDate(routine, dateIso)}
                      title={`Programma "${routine.name}" nel calendario`}
                    />
                  </div>
                )}

                {/* Inline Delete Confirmation */}
                {!isClient && isConfirming && (
                  <div className="px-4 py-3 bg-[#F5F7FA] dark:bg-[#1C1C1E] border-t border-slate-200/90 dark:border-[#222225] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-xs font-medium text-red-700 dark:text-[#EF4444]">
                      Eliminare questa scheda?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-7 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[11px] font-medium text-slate-800 dark:text-[#FFFFFF] cursor-pointer"
                      >
                        Annulla
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRoutine(routine.id);
                          setConfirmDeleteId(null);
                        }}
                        className="h-7 px-2.5 rounded-[8px] bg-[#DC2626] dark:bg-[#EF4444] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Elimina
                      </button>
                    </div>
                  </div>
                )}

                {/* Collapsible Exercise Breakdown (Closed by Default) */}
                {routine.exercises.length > 0 && (
                  <div className="border-t border-slate-200/90 dark:border-[#222225]">
                    <button
                      type="button"
                      onClick={() => toggleRoutineExpand(routine.id)}
                      aria-expanded={isExpanded}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
                    >
                      <span className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]">
                        Elenco esercizi
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-slate-600 dark:text-[#8E8E93]">
                        <span>{routine.exercises.length} es.</span>
                        <ChevronDown
                          strokeWidth={1.75}
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    {isExpanded && (
                      <ul className="border-t border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225] px-4 text-[12px]">
                        {routine.exercises.map((ex) => {
                          const cat = normalizeTrainingCategory(ex.category);
                          const catMeta = getTrainingCategoryMeta(cat);
                          const summary = formatExerciseDisciplineSummary(ex);
                          const runningPrescription =
                            cat === 'corsa'
                              ? getRunningPrescriptionText(ex.runningConfig)
                              : '';
                          const wCount = ex.sets.filter((s) => s.type === 'warmup').length;
                          const fCount = ex.sets.filter((s) => s.type === 'failure').length;
                          const workCount = ex.sets.filter((s) => s.type === 'working').length;
                          const stations =
                            cat === 'circuit'
                              ? (ex.circuitConfig?.stations ?? []).filter((s) => s.trim())
                              : [];

                          return (
                            <li key={ex.id} className="py-2.5 space-y-2">
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                  {(cat === 'forza' || cat === 'potenza') && (
                                    <ExerciseThumbnail
                                      name={ex.name}
                                      muscleGroup={ex.muscleGroup}
                                      category={cat}
                                      role={role}
                                      exerciseImages={exerciseImages}
                                      customExercises={customExercises}
                                      onSetExerciseImage={
                                        !isClient ? onSetExerciseImage : undefined
                                      }
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-medium text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                                        {ex.name}
                                      </span>
                                      <span
                                        className={`shrink-0 rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${catMeta.badgeClass}`}
                                      >
                                        {catMeta.shortLabel}
                                      </span>
                                    </div>
                                    {cat !== 'corsa' && (
                                      <div className="mt-0.5 text-[11px] font-medium tabular-nums text-slate-800/85 dark:text-[#FFFFFF]/85">
                                        {summary}
                                      </div>
                                    )}
                                    {cat === 'forza' && (
                                      <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                                        {ex.muscleGroup === 'Core'
                                          ? 'Core / Addome'
                                          : ex.muscleGroup}
                                      </div>
                                    )}
                                    {ex.notes?.trim() && (
                                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-[#8E8E93] italic leading-snug">
                                        {ex.notes.trim()}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {cat === 'forza' && (
                                  <div className="flex items-center gap-2 tabular-nums text-[11px] text-slate-600 dark:text-[#8E8E93] shrink-0 pt-0.5">
                                    <span>
                                      {wCount > 0 ? `${wCount}W` : ''}
                                      {wCount > 0 && (workCount > 0 || fCount > 0) ? ' + ' : ''}
                                      {workCount > 0 ? (
                                        <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
                                          {workCount}
                                        </strong>
                                      ) : null}
                                      {workCount > 0 && fCount > 0 ? ' + ' : ''}
                                      {fCount > 0 ? (
                                        <strong className="font-semibold text-red-700 dark:text-[#EF4444]">
                                          {fCount}F
                                        </strong>
                                      ) : null}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5">
                                      <Clock className="w-3 h-3" strokeWidth={1.75} />
                                      {ex.restSeconds}s
                                    </span>
                                  </div>
                                )}
                              </div>

                              {cat === 'forza' &&
                                ex.sets.length > 0 &&
                                (hasAnyExplicitSetTargets(ex.sets) ||
                                  ((wCount > 0 || fCount > 0) &&
                                    Boolean(
                                      ex.targetLoad ||
                                        ex.targetReps ||
                                        ex.targetRpe ||
                                        ex.targetRir
                                    ))) && (
                                  <div className="rounded-lg bg-white/70 dark:bg-[#111113]/70 border border-slate-200/80 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]/70 px-2.5 py-1">
                                    {ex.sets.map((s, sIdx) => {
                                      const badgeLabel = getSetBadgeLabel(ex.sets, sIdx);
                                      const setSummary = formatSetTargetSummary(s, ex);
                                      return (
                                        <div
                                          key={s.id}
                                          className="py-1 flex items-center justify-between gap-2 text-[11px] tabular-nums"
                                        >
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <span
                                              className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded font-semibold text-[10px] ${
                                                s.type === 'warmup'
                                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                                  : s.type === 'failure'
                                                  ? 'bg-[#DC2626]/12 dark:bg-[#EF4444]/15 text-red-700 dark:text-[#EF4444]'
                                                  : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF]'
                                              }`}
                                            >
                                              {badgeLabel}
                                            </span>
                                            {s.type === 'warmup' && (
                                              <span className="text-[10px] font-medium text-amber-700/85 dark:text-amber-400/85">
                                                Risc.
                                              </span>
                                            )}
                                            {s.type === 'failure' && (
                                              <span className="text-[10px] font-medium text-red-700/85 dark:text-[#EF4444]/85">
                                                Cedim.
                                              </span>
                                            )}
                                          </div>
                                          <span className="font-medium text-slate-800 dark:text-[#FFFFFF] text-right truncate">
                                            {setSummary || '—'}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                              {cat === 'corsa' && (() => {
                                const targetChips = buildRunningMetricChips(ex.runningConfig);
                                return (
                                  <div className="rounded-lg bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#222225] px-3 py-2.5 space-y-2">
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
                                    <div className="text-[12px] leading-relaxed text-slate-800 dark:text-[#FFFFFF] whitespace-pre-line">
                                      {runningPrescription ||
                                        (targetChips.length === 0 ? (
                                          <span className="text-slate-600 dark:text-[#8E8E93] italic">
                                            Nessuna prescrizione inserita
                                          </span>
                                        ) : null)}
                                    </div>
                                  </div>
                                );
                              })()}

                              {stations.length > 0 && (
                                <ol className="pl-0.5 space-y-0.5 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                                  {stations.map((st, sIdx) => (
                                    <li key={sIdx} className="flex items-baseline gap-1.5">
                                      <span className="font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF]">
                                        {sIdx + 1}.
                                      </span>
                                      <span>{st}</span>
                                    </li>
                                  ))}
                                </ol>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {/* Primary CTA: Avvia Allenamento (Client View & Operator Personal Profile) */}
                {canStartSession && (
                  <div className="p-3.5 pt-2.5 border-t border-black/10 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => requestStartRoutine(routine)}
                      className={`w-full h-10 rounded-[10px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${primaryMeta.buttonClass}`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Avvia Allenamento</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Standalone Exercise Library Browser & Photo Manager (Operator Only) */}
      {!isClient && (
        <ExercisePickerModal
          open={libraryOpen}
          mode="browse"
          role={role}
          customExercises={customExercises}
          exerciseImages={exerciseImages}
          onClose={() => setLibraryOpen(false)}
          onAddCustomExercise={onAddCustomExercise}
          onDeleteCustomExercise={onDeleteCustomExercise}
          onSetExerciseImage={onSetExerciseImage}
        />
      )}
    </div>
  );
}
