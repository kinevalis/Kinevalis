import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExerciseCatalogItem,
  ExerciseImageMap,
  MuscleGroup,
  RoutineExercise,
  SetType,
  WorkoutRoutine,
} from '../../types/training';
import { getSetBadgeLabel, MUSCLE_GROUPS, nextSetType } from '../../utils/training';
import {
  blockInvalidNumericKeyDown,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';

interface RoutineEditorModalProps {
  routine: WorkoutRoutine | null;
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  onCancel: () => void;
  onSave: (saved: WorkoutRoutine) => void;
  onAddCustomExercise: (item: ExerciseCatalogItem) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

export function RoutineEditorModal({
  routine,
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
      sets: ex.sets.map((s) => ({ ...s })),
    })) ?? []
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAddExercise = (exName: string, muscleGroup: MuscleGroup) => {
    setErrorMsg(null);
    const created: RoutineExercise = {
      id: `rex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: exName,
      muscleGroup,
      tut: '',
      restSeconds: 120,
      notes: '',
      sets: [
        { id: `rset_${Date.now()}_1`, type: 'working' },
        { id: `rset_${Date.now()}_2`, type: 'working' },
        { id: `rset_${Date.now()}_3`, type: 'working' },
      ],
    };
    setExercises((prev) => [...prev, created]);
  };

  const updateExercise = (id: string, patch: Partial<RoutineExercise>) => {
    setExercises((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));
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
                },
              ],
            }
          : ex
      )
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
      setErrorMsg('Inserisci un nome per la scheda (es. Upper A, Lower B).');
      return;
    }
    if (exercises.length === 0) {
      setErrorMsg('Aggiungi almeno un esercizio alla scheda.');
      return;
    }

    const now = new Date().toISOString();
    const saved: WorkoutRoutine = {
      id: routine?.id ?? `rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      createdAt: routine?.createdAt ?? now,
      updatedAt: now,
      exercises: exercises.map((ex) => ({
        ...ex,
        name: ex.name.trim() || 'Esercizio',
        tut: ex.tut.trim(),
        restSeconds: Math.max(0, Number(ex.restSeconds) || 0),
        notes: ex.notes.trim(),
        sets:
          ex.sets.length > 0
            ? ex.sets
            : [{ id: `rset_${Date.now()}_fallback`, type: 'working' }],
      })),
    };

    onSave(saved);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]">
            {routine ? 'Modifica Scheda' : 'Nuova Scheda'}
          </h2>
          <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
            Configura esercizi, serie (W, Allenanti, F), TUT, recupero e note.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-[10px] bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
          <span>Annulla</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-4 py-3 text-[13px] font-medium text-[#DC2626] dark:text-[#EF4444]"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Routine Name */}
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-4">
          <label
            htmlFor="routine-name"
            className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1.5"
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
            placeholder="Es. Upper A — Forza, Lower B — Ipertrofia"
            className="w-full h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] focus:bg-white dark:focus:bg-[#111113] px-3 text-[14px] font-medium text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
          />
        </div>

        {/* Exercises List */}
        <div className="space-y-3.5">
          {exercises.map((ex, idx) => (
            <div
              key={ex.id}
              className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden"
            >
              <div className="p-4 space-y-3.5">
                {/* Exercise Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-0">
                    <ExerciseThumbnail
                      name={ex.name}
                      muscleGroup={ex.muscleGroup}
                      role="operator"
                      exerciseImages={exerciseImages}
                      customExercises={customExercises}
                      onSetExerciseImage={onSetExerciseImage}
                    />
                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) => updateExercise(ex.id, { name: e.target.value })}
                        aria-label="Nome esercizio"
                        className="sm:col-span-7 h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-3 text-[13px] font-semibold text-[#111113] dark:text-[#FFFFFF] focus:outline-none"
                      />
                      <select
                        value={ex.muscleGroup}
                        onChange={(e) =>
                          updateExercise(ex.id, { muscleGroup: e.target.value as MuscleGroup })
                        }
                        aria-label="Gruppo muscolare"
                        className="sm:col-span-5 h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] focus:outline-none"
                      >
                        {MUSCLE_GROUPS.map((mg) => (
                          <option key={mg} value={mg}>
                            {mg === 'Core' ? 'Core / Addome' : mg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => moveExercise(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Sposta su"
                      className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveExercise(idx, 1)}
                      disabled={idx === exercises.length - 1}
                      aria-label="Sposta giù"
                      className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeExercise(ex.id)}
                      aria-label={`Rimuovi ${ex.name}`}
                      className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                {/* TUT + Rest Timer + Technical Notes */}
                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                      TUT / Tempo
                    </label>
                    <input
                      type="text"
                      value={ex.tut}
                      onChange={(e) => updateExercise(ex.id, { tut: e.target.value })}
                      placeholder="3-1-1-0"
                      className="w-full h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] tabular-nums text-[#111113] dark:text-[#FFFFFF] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                      Recupero (sec)
                    </label>
                    <div className="relative flex items-center">
                      <Clock className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93] absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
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
                        className="w-full h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] pl-7 pr-6 text-[12px] tabular-nums text-[#111113] dark:text-[#FFFFFF] focus:outline-none"
                      />
                      <span className="pointer-events-none absolute right-2 text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                        s
                      </span>
                    </div>
                  </div>

                  <div className="col-span-2 sm:col-span-6">
                    <label className="block text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                      Note tecniche
                    </label>
                    <input
                      type="text"
                      value={ex.notes}
                      onChange={(e) => updateExercise(ex.id, { notes: e.target.value })}
                      placeholder='Es. Fermo 1" al petto, gomiti a 45°'
                      className="w-full h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2.5 text-[12px] text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Pre-configured Sets (Warmup / Working / Failure) */}
              <div className="px-4 py-3 border-t border-[#E5E5EA] dark:border-[#222225] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                    Serie predefinite ({ex.sets.length}) — tocca per cambiare W / Allenante / F
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addSetToExercise(ex.id, 'warmup')}
                      className="h-7 px-2.5 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] text-amber-600 dark:text-amber-400 text-[11px] font-semibold cursor-pointer"
                    >
                      + Risc. (W)
                    </button>
                    <button
                      type="button"
                      onClick={() => addSetToExercise(ex.id, 'working')}
                      className="h-7 px-2.5 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF] text-[11px] font-semibold cursor-pointer"
                    >
                      + Allenante
                    </button>
                    <button
                      type="button"
                      onClick={() => addSetToExercise(ex.id, 'failure')}
                      className="h-7 px-2.5 rounded-lg bg-[#DC2626]/10 dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#EF4444] text-[11px] font-semibold cursor-pointer"
                    >
                      + Cedimento (F)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {ex.sets.map((setItem, sIdx) => {
                    const badge = getSetBadgeLabel(ex.sets, sIdx);
                    const badgeClasses =
                      setItem.type === 'warmup'
                        ? 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-amber-600 dark:text-amber-400'
                        : setItem.type === 'failure'
                        ? 'bg-[#DC2626]/10 dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#EF4444]'
                        : 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF]';

                    const badgeTooltip =
                      setItem.type === 'warmup'
                        ? 'Riscaldamento (W) — tocca per Allenante'
                        : setItem.type === 'failure'
                        ? 'A Cedimento (F) — tocca per Riscaldamento'
                        : 'Allenante — tocca per A Cedimento (F)';

                    return (
                      <div
                        key={setItem.id}
                        className="inline-flex items-center rounded-lg border border-[#E5E5EA] dark:border-[#222225] p-0.5 gap-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => cycleSetType(ex.id, setItem.id)}
                          title={badgeTooltip}
                          className={`h-7 min-w-[30px] px-2 rounded-md text-[12px] font-semibold tabular-nums cursor-pointer ${badgeClasses}`}
                        >
                          {badge}
                        </button>
                        {ex.sets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSet(ex.id, setItem.id)}
                            aria-label="Rimuovi serie"
                            className="h-7 w-6 rounded-md text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3 h-3" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add Exercise Trigger */}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full h-11 rounded-xl border border-dashed border-[#E5E5EA] dark:border-[#222225] hover:border-[#EA580C] dark:hover:border-[#F97316] bg-white dark:bg-[#111113] text-[13px] font-medium text-[#111113] dark:text-[#FFFFFF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          <span>Aggiungi Esercizio</span>
        </button>

        {/* Save Routine CTA */}
        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF] text-[13px] font-medium cursor-pointer"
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
        open={pickerOpen}
        role="operator"
        customExercises={customExercises}
        exerciseImages={exerciseImages}
        onClose={() => setPickerOpen(false)}
        onSelectExercise={handleAddExercise}
        onAddCustomExercise={onAddCustomExercise}
        onDeleteCustomExercise={onDeleteCustomExercise}
        onSetExerciseImage={onSetExerciseImage}
      />
    </div>
  );
}
