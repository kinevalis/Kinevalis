import React, { useState } from 'react';
import { Check, Plus, Save, Trash2, X } from 'lucide-react';
import type {
  SetType,
  WorkoutExerciseLog,
  WorkoutSessionRecord,
  WorkoutSetLog,
} from '../../types/training';
import {
  calculateSessionSummary,
  createEmptySetLog,
  getSetBadgeLabel,
  nextSetType,
  normalizeTrainingCategory,
} from '../../utils/training';
import { CustomDatePicker } from '../CustomDatePicker';
import {
  blockInvalidNumericKeyDown,
  clampNumericString,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import { RunningMetricsEditor } from './RunningMetricsEditor';
import {
  normalizeRunningFields,
  parseDurationToSeconds,
} from '../../utils/runningMetrics';

interface EditWorkoutSessionModalProps {
  session: WorkoutSessionRecord;
  onCancel: () => void;
  onSave: (updated: WorkoutSessionRecord) => void;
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

export function EditWorkoutSessionModal({
  session,
  onCancel,
  onSave,
}: EditWorkoutSessionModalProps) {
  const [name, setName] = useState(session.name);
  const [date, setDate] = useState(session.date);
  const [durationMinutes, setDurationMinutes] = useState(
    String(Math.max(1, Math.round(session.durationSeconds / 60)))
  );
  const [exercises, setExercises] = useState<WorkoutExerciseLog[]>(() =>
    session.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({ ...s })),
    }))
  );

  const updateExercise = (exId: string, patch: Partial<WorkoutExerciseLog>) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === exId ? { ...ex, ...patch } : ex))
    );
  };

  const updateSet = (exId: string, setId: string, patch: Partial<WorkoutSetLog>) => {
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

  const addSet = (exId: string) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? {
              ...ex,
              sets: [
                ...ex.sets,
                { ...createEmptySetLog('working'), completed: true },
              ],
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

  const removeExercise = (exId: string) => {
    setExercises((prev) => prev.filter((ex) => ex.id !== exId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, parseInt(durationMinutes, 10) || 1);
    const sanitizedExercises: WorkoutExerciseLog[] = exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({
        ...s,
        weightKg: clampNumericString(s.weightKg, 1000, true),
        reps: clampNumericString(s.reps, 1000, false),
        rpe: clampNumericString(s.rpe, 10, true),
        rir: clampNumericString(s.rir, 10, false),
      })),
    }));
    const updated: WorkoutSessionRecord = {
      ...session,
      name: name.trim() || 'Allenamento',
      date,
      durationSeconds: mins * 60,
      exercises: sanitizedExercises,
      summary: calculateSessionSummary(sanitizedExercises, true),
    };
    onSave(updated);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF]">
            Modifica Sessione Salvata
          </h2>
          <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
            Tonnellaggio, serie per distretto e 1RM verranno ricalcolati automaticamente.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[12px] font-medium text-slate-800 dark:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
          <span>Annulla</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Session Meta */}
        <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="edit-ws-name"
              className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
            >
              Nome sessione
            </label>
            <input
              id="edit-ws-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-3 text-[13px] font-medium text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <span className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
              Data
            </span>
            <CustomDatePicker value={date} onChange={setDate} ariaLabel="Data sessione" />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="edit-ws-dur"
              className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
            >
              Durata (min)
            </label>
            <input
              id="edit-ws-dur"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={durationMinutes}
              onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
              onChange={(e) => setDurationMinutes(sanitizeIntegerInput(e.target.value))}
              className="w-full h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-3 text-[13px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
            />
          </div>
        </div>

        {/* Exercises & Sets */}
        <div className="space-y-3.5">
          {exercises.map((ex) => {
            const cat = normalizeTrainingCategory(ex.category);
            return (
              <div
                key={ex.id}
                className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
                      {ex.name}
                    </h3>
                    {cat !== 'corsa' && (
                      <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-1 flex flex-wrap items-center gap-2">
                        <span>{ex.muscleGroup}</span>
                        <input
                          type="text"
                          value={ex.tut}
                          onChange={(e) => updateExercise(ex.id, { tut: e.target.value })}
                          placeholder="TUT"
                          aria-label="TUT esercizio"
                          className="w-20 h-6 rounded-md bg-slate-100/90 dark:bg-[#1C1C1E] px-2 text-[11px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                        />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExercise(ex.id)}
                    aria-label={`Rimuovi ${ex.name}`}
                    className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>

                {cat === 'corsa' ? (
                  <div className="w-full min-w-0 p-3.5 sm:p-4 overflow-x-hidden">
                    <RunningMetricsEditor
                      mode="log"
                      compact
                      value={normalizeRunningFields(ex.runningLog)}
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
                          },
                        });
                      }}
                    />
                  </div>
                ) : (
                  <>
                    <div className="px-3 sm:px-4 py-2">
                      <div className="grid grid-cols-[38px_1fr_1fr_56px_38px_24px] gap-1.5 pb-1.5 text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] text-center border-b border-slate-200/90 dark:border-[#222225]">
                        <span>Set</span>
                        <span>Kg</span>
                        <span>Rip</span>
                        <span>{session.effortMetric === 'rir' ? 'RIR' : 'RPE'}</span>
                        <span>OK</span>
                        <span className="sr-only">Elimina</span>
                      </div>

                      <div className="divide-y divide-slate-200/80 dark:divide-[#222225]/70">
                        {ex.sets.map((s, idx) => (
                          <div
                            key={s.id}
                            className="grid grid-cols-[38px_1fr_1fr_56px_38px_24px] gap-1.5 items-center py-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => updateSet(ex.id, s.id, { type: nextSetType(s.type) })}
                              className={`h-9 rounded-lg text-[12px] font-semibold tabular-nums flex items-center justify-center cursor-pointer ${getSetBadgeStyle(
                                s.type
                              )}`}
                            >
                              {getSetBadgeLabel(ex.sets, idx)}
                            </button>

                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              value={s.weightKg}
                              onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                              onChange={(e) =>
                                updateSet(ex.id, s.id, {
                                  weightKg: sanitizeDecimalInput(e.target.value, 1000, s.weightKg),
                                })
                              }
                              className="h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2 text-center text-[13px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                            />

                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              value={s.reps}
                              onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                              onChange={(e) =>
                                updateSet(ex.id, s.id, {
                                  reps: sanitizeIntegerInput(e.target.value, 1000, s.reps),
                                })
                              }
                              className="h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-2 text-center text-[13px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                            />

                            {session.effortMetric === 'rir' ? (
                              <input
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                value={s.rir}
                                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                                onChange={(e) =>
                                  updateSet(ex.id, s.id, {
                                    rir: sanitizeIntegerInput(e.target.value, 10, s.rir),
                                  })
                                }
                                className="h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-1 text-center text-[13px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                              />
                            ) : (
                              <input
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                value={s.rpe}
                                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                onChange={(e) =>
                                  updateSet(ex.id, s.id, {
                                    rpe: sanitizeDecimalInput(e.target.value, 10, s.rpe),
                                  })
                                }
                                className="h-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] px-1 text-center text-[13px] font-semibold tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none"
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => updateSet(ex.id, s.id, { completed: !s.completed })}
                              className={`h-9 rounded-lg flex items-center justify-center cursor-pointer ${
                                s.completed
                                  ? 'bg-[#10B981] text-white'
                                  : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93]'
                              }`}
                            >
                              <Check className="w-4 h-4" strokeWidth={2.25} />
                            </button>

                            <button
                              type="button"
                              onClick={() => removeSet(ex.id, s.id)}
                              aria-label="Rimuovi serie"
                              className="h-8 rounded-md text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => addSet(ex.id)}
                      className="w-full h-9 border-t border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Aggiungi serie</span>
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2.5">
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
            <span>Aggiorna Sessione</span>
          </button>
        </div>
      </form>
    </div>
  );
}
