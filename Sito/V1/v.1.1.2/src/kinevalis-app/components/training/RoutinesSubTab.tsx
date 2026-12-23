import React, { useState } from 'react';
import {
  BookOpen,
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
  WorkoutRoutine,
} from '../../types/training';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { RoutineEditorModal } from './RoutineEditorModal';

interface RoutinesSubTabProps {
  role: AppRole;
  routines: WorkoutRoutine[];
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  hasActiveWorkout: boolean;
  onStartFromRoutine: (routine: WorkoutRoutine) => void;
  onStartFreeWorkout: () => void;
  onResumeActiveWorkout: () => void;
  onSaveRoutine: (routine: WorkoutRoutine) => void;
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
  routines,
  customExercises,
  exerciseImages,
  hasActiveWorkout,
  onStartFromRoutine,
  onStartFreeWorkout,
  onResumeActiveWorkout,
  onSaveRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
  onAddCustomExercise,
  onDeleteCustomExercise,
  onSetExerciseImage,
}: RoutinesSubTabProps) {
  const isClient = role === 'client';
  const [editorState, setEditorState] = useState<{
    open: boolean;
    routine: WorkoutRoutine | null;
  }>({ open: false, routine: null });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedRoutineIds, setExpandedRoutineIds] = useState<Record<string, boolean>>({});
  const [pendingStart, setPendingStart] = useState<
    { kind: 'free' } | { kind: 'routine'; routine: WorkoutRoutine } | null
  >(null);

  if (!isClient && editorState.open) {
    return (
      <RoutineEditorModal
        routine={editorState.routine}
        customExercises={customExercises}
        exerciseImages={exerciseImages}
        onCancel={() => setEditorState({ open: false, routine: null })}
        onSave={(saved) => {
          onSaveRoutine(saved);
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
    if (!isClient) return;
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
            className="h-10 sm:h-11 px-3.5 rounded-[10px] bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] text-[#111113] dark:text-white font-medium text-[12px] sm:text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#6E6E73] dark:text-[#8E8E93] shrink-0" strokeWidth={1.75} />
            <span>Libreria esercizi</span>
          </button>
        </div>
      )}

      {/* Warning Banner when starting a new session while one is already running (Client View only) */}
      {isClient && pendingStart && (
        <div
          role="alert"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#EA580C]/45 dark:border-[#F97316]/45 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-[12px] text-[#111113] dark:text-[#FFFFFF]">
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
              className="h-8 px-3 rounded-[8px] border border-[#E5E5EA] dark:border-[#222225] text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] cursor-pointer"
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
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] px-5 py-10 text-center max-w-lg mx-auto">
          <Dumbbell
            className="w-6 h-6 text-[#6E6E73] dark:text-[#8E8E93] mx-auto mb-3"
            strokeWidth={1.75}
          />
          <h2 className="text-[15px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
            {isClient ? 'Nessuna scheda assegnata' : 'Nessuna scheda salvata'}
          </h2>
          <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-1.5 max-w-xs mx-auto leading-relaxed">
            {isClient
              ? "Nessuna scheda assegnata dall'Operatore. Le schede preparate compariranno automaticamente qui."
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
            const workingSetCount = routine.exercises.reduce(
              (acc, ex) => acc + ex.sets.filter((s) => s.type !== 'warmup').length,
              0
            );
            const isConfirming = confirmDeleteId === routine.id;
            const isExpanded = Boolean(expandedRoutineIds[routine.id]);

            return (
              <article
                key={routine.id}
                className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden"
              >
                {/* Routine Header */}
                <div className="px-4 py-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF] truncate">
                      {routine.name}
                    </h3>
                    <div className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
                      {routine.exercises.length}{' '}
                      {routine.exercises.length === 1 ? 'esercizio' : 'esercizi'} ·{' '}
                      {workingSetCount} serie allenanti
                    </div>
                  </div>

                  {!isClient && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditorState({ open: true, routine })}
                        aria-label={`Modifica scheda ${routine.name}`}
                        title="Modifica"
                        className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateRoutine(routine)}
                        aria-label={`Duplica scheda ${routine.name}`}
                        title="Duplica"
                        className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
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
                        className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Delete Confirmation */}
                {!isClient && isConfirming && (
                  <div className="px-4 py-2.5 bg-[#F5F5F7] dark:bg-[#1C1C1E] border-t border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[#DC2626] dark:text-[#EF4444]">
                      Eliminare questa scheda?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-7 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] text-[11px] font-medium text-[#111113] dark:text-[#FFFFFF] cursor-pointer"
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
                  <div className="border-t border-[#E5E5EA] dark:border-[#222225]">
                    <button
                      type="button"
                      onClick={() => toggleRoutineExpand(routine.id)}
                      aria-expanded={isExpanded}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
                    >
                      <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                        Elenco esercizi
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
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
                      <ul className="border-t border-[#E5E5EA] dark:border-[#222225] divide-y divide-[#E5E5EA] dark:divide-[#222225] px-4 text-[12px]">
                        {routine.exercises.map((ex) => {
                          const wCount = ex.sets.filter((s) => s.type === 'warmup').length;
                          const fCount = ex.sets.filter((s) => s.type === 'failure').length;
                          const workCount = ex.sets.filter((s) => s.type === 'working').length;
                          return (
                            <li
                              key={ex.id}
                              className="py-2.5 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ExerciseThumbnail
                                  name={ex.name}
                                  muscleGroup={ex.muscleGroup}
                                  role={role}
                                  exerciseImages={exerciseImages}
                                  customExercises={customExercises}
                                  onSetExerciseImage={!isClient ? onSetExerciseImage : undefined}
                                />
                                <div className="min-w-0">
                                  <span className="font-medium text-[#111113] dark:text-[#FFFFFF] truncate block">
                                    {ex.name}
                                  </span>
                                  <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                                    {ex.muscleGroup === 'Core' ? 'Core / Addome' : ex.muscleGroup}
                                    {ex.tut ? ` · TUT ${ex.tut}` : ''}
                                  </span>
                                  {ex.notes?.trim() && (
                                    <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#8E8E93] italic leading-snug">
                                      {ex.notes.trim()}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 tabular-nums text-[11px] text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
                                <span>
                                  {wCount > 0 ? `${wCount}W` : ''}
                                  {wCount > 0 && (workCount > 0 || fCount > 0) ? ' + ' : ''}
                                  {workCount > 0 ? (
                                    <strong className="font-semibold text-[#111113] dark:text-[#FFFFFF]">
                                      {workCount}
                                    </strong>
                                  ) : null}
                                  {workCount > 0 && fCount > 0 ? ' + ' : ''}
                                  {fCount > 0 ? (
                                    <strong className="font-semibold text-[#DC2626] dark:text-[#EF4444]">
                                      {fCount}F
                                    </strong>
                                  ) : null}
                                </span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Clock className="w-3 h-3" strokeWidth={1.75} />
                                  {ex.restSeconds}s
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {/* Primary CTA: Avvia Allenamento (Client View ONLY) */}
                {isClient && (
                  <div className="p-3.5 pt-2.5 border-t border-[#E5E5EA] dark:border-[#222225]">
                    <button
                      type="button"
                      onClick={() => requestStartRoutine(routine)}
                      className="w-full h-10 rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
