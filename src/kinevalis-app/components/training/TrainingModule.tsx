import React, { useEffect, useState } from 'react';
import type {
  AppRole,
  ClientProfile,
  ThemeMode,
} from '../../types/anthropometry';
import type {
  ActiveWorkoutSession,
  ExerciseCatalogItem,
  ExerciseImageMap,
  RestTimerAlertMode,
  ScheduledWorkout,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../../types/training';
import {
  buildActiveSessionFromRoutine,
  convertLiveExercisesToRoutineExercises,
  getRoutinePrimaryCategory,
} from '../../utils/training';
import { scrollToTopInstant } from '../../utils/scroll';
import { SegmentedControl, type SegmentedTabItem } from '../ui/SegmentedControl';
import { RoutinesSubTab } from './RoutinesSubTab';
import { LiveSessionSubTab } from './LiveSessionSubTab';
import { TrainingHistorySubTab } from './TrainingHistorySubTab';

export type TrainingSubTab = 'routines' | 'live' | 'history';

interface TrainingModuleProps {
  role: AppRole;
  isPersonalProfile?: boolean;
  theme: ThemeMode;
  client: ClientProfile;
  exerciseImages: ExerciseImageMap;
  restAlertMode: RestTimerAlertMode;
  requestedSubTab?: { tab: TrainingSubTab; nonce: number } | null;
  onChangeRestAlertMode: (mode: RestTimerAlertMode) => void;
  onUpdateClientTraining: (
    updater: (client: ClientProfile) => ClientProfile
  ) => void;
  onSetExerciseImage: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

export function TrainingModule({
  role,
  isPersonalProfile = false,
  theme,
  client,
  exerciseImages,
  restAlertMode,
  requestedSubTab,
  onChangeRestAlertMode,
  onUpdateClientTraining,
  onSetExerciseImage,
}: TrainingModuleProps) {
  const isClient = role === 'client';
  const canRunLive = isClient || isPersonalProfile;

  const [subTab, setSubTab] = useState<TrainingSubTab>(() => {
    if (requestedSubTab) {
      return !canRunLive && requestedSubTab.tab === 'live' ? 'routines' : requestedSubTab.tab;
    }
    return canRunLive && client.activeWorkout ? 'live' : 'routines';
  });

  useEffect(() => {
    if (requestedSubTab) {
      setSubTab(
        !canRunLive && requestedSubTab.tab === 'live' ? 'routines' : requestedSubTab.tab
      );
      scrollToTopInstant();
    }
  }, [requestedSubTab, canRunLive]);

  useEffect(() => {
    if (canRunLive && client.activeWorkout) {
      setSubTab('live');
    } else if (subTab === 'live') {
      setSubTab('routines');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id, canRunLive]);

  const handleSelectSubTab = (next: TrainingSubTab) => {
    if (!canRunLive && next === 'live') {
      setSubTab('routines');
      scrollToTopInstant();
      return;
    }
    setSubTab(next);
    scrollToTopInstant();
  };

  const activeSubTab: TrainingSubTab = !canRunLive && subTab === 'live' ? 'routines' : subTab;

  const handleSaveRoutine = (saved: WorkoutRoutine, scheduledDates?: string[]) => {
    if (isClient) return;
    const primaryCategory = getRoutinePrimaryCategory(saved);
    onUpdateClientTraining((c) => {
      const exists = c.routines.some((r) => r.id === saved.id);
      const nextRoutines = exists
        ? c.routines.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...c.routines];

      let nextScheduled = c.scheduledWorkouts.map((sw) =>
        sw.workoutId === saved.id && !sw.completed
          ? {
              ...sw,
              workoutTitle: saved.name,
              category: primaryCategory,
            }
          : sw
      );

      if (scheduledDates !== undefined) {
        const desiredSet = new Set(scheduledDates);
        // Keep completed entries and entries for other routines; remove deselected uncompleted dates
        nextScheduled = nextScheduled.filter(
          (sw) => sw.workoutId !== saved.id || sw.completed || desiredSet.has(sw.date)
        );
        // Add newly selected dates that don't already have an entry for this routine
        const existingDates = new Set(
          nextScheduled
            .filter((sw) => sw.workoutId === saved.id)
            .map((sw) => sw.date)
        );
        const toAdd: ScheduledWorkout[] = [];
        for (const dateIso of desiredSet) {
          if (!existingDates.has(dateIso)) {
            toAdd.push({
              id: `sched_${dateIso}_${saved.id}_${Math.random().toString(36).slice(2, 6)}`,
              workoutId: saved.id,
              workoutTitle: saved.name,
              category: primaryCategory,
              date: dateIso,
              completed: false,
            });
          }
        }
        nextScheduled = [...nextScheduled, ...toAdd].sort((a, b) =>
          a.date.localeCompare(b.date)
        );
      }

      return {
        ...c,
        routines: nextRoutines,
        scheduledWorkouts: nextScheduled,
      };
    });
  };

  const handleScheduleWorkout = (routine: WorkoutRoutine, dateIso: string) => {
    if (isClient) return;
    const primaryCategory = getRoutinePrimaryCategory(routine);
    onUpdateClientTraining((c) => {
      const alreadyExists = c.scheduledWorkouts.some(
        (sw) => sw.workoutId === routine.id && sw.date === dateIso && !sw.completed
      );
      if (alreadyExists) return c;
      const created: ScheduledWorkout = {
        id: `sched_${dateIso}_${routine.id}_${Math.random().toString(36).slice(2, 6)}`,
        workoutId: routine.id,
        workoutTitle: routine.name,
        category: primaryCategory,
        date: dateIso,
        completed: false,
      };
      return {
        ...c,
        scheduledWorkouts: [...c.scheduledWorkouts, created].sort((a, b) =>
          a.date.localeCompare(b.date)
        ),
      };
    });
  };

  const handleToggleRoutineDate = (routine: WorkoutRoutine, dateIso: string) => {
    if (isClient) return;
    const primaryCategory = getRoutinePrimaryCategory(routine);
    onUpdateClientTraining((c) => {
      const existingUncompleted = c.scheduledWorkouts.find(
        (sw) => sw.workoutId === routine.id && sw.date === dateIso && !sw.completed
      );
      if (existingUncompleted) {
        return {
          ...c,
          scheduledWorkouts: c.scheduledWorkouts.filter(
            (sw) => sw.id !== existingUncompleted.id
          ),
        };
      }
      const created: ScheduledWorkout = {
        id: `sched_${dateIso}_${routine.id}_${Math.random().toString(36).slice(2, 6)}`,
        workoutId: routine.id,
        workoutTitle: routine.name,
        category: primaryCategory,
        date: dateIso,
        completed: false,
      };
      return {
        ...c,
        scheduledWorkouts: [...c.scheduledWorkouts, created].sort((a, b) =>
          a.date.localeCompare(b.date)
        ),
      };
    });
  };

  const handleUnscheduleWorkout = (scheduleId: string) => {
    if (isClient) return;
    onUpdateClientTraining((c) => ({
      ...c,
      scheduledWorkouts: c.scheduledWorkouts.filter((sw) => sw.id !== scheduleId),
    }));
  };

  const handleDuplicateRoutine = (routine: WorkoutRoutine) => {
    if (isClient) return;
    const now = new Date().toISOString();
    const copy: WorkoutRoutine = {
      ...routine,
      id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: `${routine.name} (Copia)`,
      createdAt: now,
      updatedAt: now,
      exercises: routine.exercises.map((ex, i) => ({
        ...ex,
        id: `rex_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        sets: ex.sets.map((s, j) => ({
          ...s,
          id: `rset_${Date.now()}_${i}_${j}_${Math.random().toString(36).slice(2, 5)}`,
        })),
      })),
    };
    onUpdateClientTraining((c) => ({
      ...c,
      routines: [copy, ...c.routines],
    }));
  };

  const handleDeleteRoutine = (routineId: string) => {
    if (isClient) return;
    onUpdateClientTraining((c) => ({
      ...c,
      routines: c.routines.filter((r) => r.id !== routineId),
      scheduledWorkouts: c.scheduledWorkouts.filter(
        (sw) => sw.workoutId !== routineId || sw.completed
      ),
    }));
  };

  const handleStartFromRoutine = (routine: WorkoutRoutine) => {
    if (!canRunLive) return;
    const live = buildActiveSessionFromRoutine(routine);
    onUpdateClientTraining((c) => ({
      ...c,
      activeWorkout: live,
    }));
    handleSelectSubTab('live');
  };

  const handleStartFromScheduledWorkout = (
    scheduled: ScheduledWorkout,
    routine: WorkoutRoutine
  ) => {
    if (!canRunLive) return;
    const live = buildActiveSessionFromRoutine(routine, {
      scheduledWorkoutId: scheduled.id,
      scheduledDate: scheduled.date,
    });
    onUpdateClientTraining((c) => ({
      ...c,
      activeWorkout: live,
    }));
    handleSelectSubTab('live');
  };

  const handleStartFreeWorkout = () => {
    // Live free workout disabled in both Operator View and Client View
    return;
  };

  const handleChangeActiveWorkout = (next: ActiveWorkoutSession | null) => {
    onUpdateClientTraining((c) => ({
      ...c,
      activeWorkout: next,
    }));
  };

  const handleFinishWorkout = (params: {
    session: WorkoutSessionRecord;
    updateSourceRoutine: boolean;
    saveAsNewRoutineName?: string;
    scheduledWorkoutId?: string;
  }) => {
    onUpdateClientTraining((c) => {
      let nextRoutines = c.routines;

      if (!isClient && params.updateSourceRoutine && params.session.sourceRoutineId) {
        const updatedExercises = convertLiveExercisesToRoutineExercises(
          params.session.exercises
        );
        nextRoutines = c.routines.map((r) =>
          r.id === params.session.sourceRoutineId
            ? {
                ...r,
                name: params.session.name,
                updatedAt: new Date().toISOString(),
                exercises: updatedExercises,
              }
            : r
        );
      } else if (!isClient && params.saveAsNewRoutineName) {
        const now = new Date().toISOString();
        const newRoutine: WorkoutRoutine = {
          id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: params.saveAsNewRoutineName,
          createdAt: now,
          updatedAt: now,
          exercises: convertLiveExercisesToRoutineExercises(params.session.exercises),
        };
        nextRoutines = [newRoutine, ...c.routines];
      }

      const normalizedSessionName = params.session.name.trim().toLowerCase();
      const sessionPrimaryCategory = getRoutinePrimaryCategory(params.session);
      const nextScheduledWorkouts = c.scheduledWorkouts.map((sw) => {
        if (sw.completed) return sw;
        const matchesExplicitSchedule =
          Boolean(params.scheduledWorkoutId) && sw.id === params.scheduledWorkoutId;
        const matchesSameDate = sw.date === params.session.date;
        const matchesId =
          Boolean(params.session.sourceRoutineId) &&
          sw.workoutId === params.session.sourceRoutineId;
        const matchesTitle =
          sw.workoutTitle.trim().toLowerCase() === normalizedSessionName;
        if (!matchesExplicitSchedule && !(matchesSameDate && (matchesId || matchesTitle))) {
          return sw;
        }
        return {
          ...sw,
          workoutTitle: params.session.name,
          category: sessionPrimaryCategory,
          completed: true,
          completedAt: params.session.finishedAt,
          sessionId: params.session.id,
          durationSeconds: params.session.durationSeconds,
        };
      });

      return {
        ...c,
        routines: nextRoutines,
        activeWorkout: null,
        workoutSessions: [params.session, ...c.workoutSessions],
        scheduledWorkouts: nextScheduledWorkouts,
      };
    });

    handleSelectSubTab('history');
  };

  const handleUpdateSession = (updated: WorkoutSessionRecord) => {
    if (isClient) return;
    onUpdateClientTraining((c) => ({
      ...c,
      workoutSessions: c.workoutSessions.map((s) =>
        s.id === updated.id ? updated : s
      ),
    }));
  };

  const handleDeleteSession = (sessionId: string) => {
    if (isClient) return;
    onUpdateClientTraining((c) => ({
      ...c,
      workoutSessions: c.workoutSessions.filter((s) => s.id !== sessionId),
    }));
  };

  const handleAddCustomExercise = (item: ExerciseCatalogItem) => {
    if (isClient) return;
    if (item.customImageUrl) {
      onSetExerciseImage(item.name, item.customImageUrl);
    }
    onUpdateClientTraining((c) => ({
      ...c,
      customExercises: [item, ...c.customExercises],
    }));
  };

  const handleDeleteCustomExercise = (id: string) => {
    if (isClient) return;
    onUpdateClientTraining((c) => ({
      ...c,
      customExercises: c.customExercises.filter((ex) => ex.id !== id),
    }));
  };

  const subTabs: Array<SegmentedTabItem<TrainingSubTab>> = canRunLive
    ? [
        { id: 'routines', label: 'Schede', shortLabel: 'Schede' },
        {
          id: 'live',
          label: 'Sessione Live',
          shortLabel: 'Live',
          indicator: client.activeWorkout !== null,
        },
        { id: 'history', label: 'Storico & Analisi', shortLabel: 'Storico' },
      ]
    : [
        { id: 'routines', label: 'Schede', shortLabel: 'Schede' },
        { id: 'history', label: 'Storico & Analisi', shortLabel: 'Storico' },
      ];

  return (
    <div className="space-y-4">
      {/* Uniform Module Header + iOS Segmented Control */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-800 dark:text-white">
              {isClient ? 'I miei allenamenti' : 'Allenamento'}
            </h1>
            <span className="text-[11px] sm:text-xs font-medium tabular-nums text-orange-800 dark:text-[#F97316]">
              {client.routines.length}{' '}
              {client.routines.length === 1 ? 'scheda' : 'schede'}
            </span>
          </div>

          <span className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
            {client.workoutSessions.length}{' '}
            {client.workoutSessions.length === 1 ? 'seduta salvata' : 'sedute salvate'}
          </span>
        </div>

        <SegmentedControl
          items={subTabs}
          value={activeSubTab}
          onChange={handleSelectSubTab}
          accent="orange"
          ariaLabel={
            isClient ? 'Sotto-sezioni I miei allenamenti' : 'Sotto-sezioni Allenamento'
          }
        />
      </div>

      {/* Active Sub-Section Content */}
      {activeSubTab === 'routines' && (
        <RoutinesSubTab
          role={role}
          allowStartSession={canRunLive}
          routines={client.routines}
          scheduledWorkouts={client.scheduledWorkouts}
          sessions={client.workoutSessions}
          customExercises={client.customExercises}
          exerciseImages={exerciseImages}
          hasActiveWorkout={canRunLive && client.activeWorkout !== null}
          onStartFromRoutine={handleStartFromRoutine}
          onStartFreeWorkout={handleStartFreeWorkout}
          onResumeActiveWorkout={() => handleSelectSubTab('live')}
          onSaveRoutine={handleSaveRoutine}
          onToggleRoutineDate={handleToggleRoutineDate}
          onDuplicateRoutine={handleDuplicateRoutine}
          onDeleteRoutine={handleDeleteRoutine}
          onAddCustomExercise={handleAddCustomExercise}
          onDeleteCustomExercise={handleDeleteCustomExercise}
          onSetExerciseImage={onSetExerciseImage}
        />
      )}

      {canRunLive && activeSubTab === 'live' && (
        <LiveSessionSubTab
          role={role}
          activeWorkout={client.activeWorkout}
          routines={client.routines}
          sessions={client.workoutSessions}
          customExercises={client.customExercises}
          exerciseImages={exerciseImages}
          restAlertMode={restAlertMode}
          onChangeRestAlertMode={onChangeRestAlertMode}
          onChangeActiveWorkout={handleChangeActiveWorkout}
          onStartFreeWorkout={handleStartFreeWorkout}
          onGoToRoutines={() => handleSelectSubTab('routines')}
          onFinishWorkout={handleFinishWorkout}
          onAddCustomExercise={handleAddCustomExercise}
          onDeleteCustomExercise={handleDeleteCustomExercise}
          onSetExerciseImage={onSetExerciseImage}
        />
      )}

      {activeSubTab === 'history' && (
        <TrainingHistorySubTab
          role={role}
          canRunLive={canRunLive}
          theme={theme}
          sessions={client.workoutSessions}
          routines={client.routines}
          scheduledWorkouts={client.scheduledWorkouts}
          onUpdateSession={handleUpdateSession}
          onDeleteSession={handleDeleteSession}
          onScheduleWorkout={handleScheduleWorkout}
          onUnscheduleWorkout={handleUnscheduleWorkout}
          onStartFromScheduledWorkout={handleStartFromScheduledWorkout}
          onGoToRoutines={() => handleSelectSubTab('routines')}
        />
      )}
    </div>
  );
}
