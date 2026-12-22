import React, { useEffect, useState } from 'react';
import type { AppRole, ClientProfile, ThemeMode } from '../../types/anthropometry';
import type {
  ActiveWorkoutSession,
  ExerciseCatalogItem,
  ExerciseImageMap,
  RestTimerAlertMode,
  WorkoutRoutine,
  WorkoutSessionRecord,
} from '../../types/training';
import {
  buildActiveSessionFromRoutine,
  convertLiveExercisesToRoutineExercises,
} from '../../utils/training';
import { scrollToTopInstant } from '../../utils/scroll';
import { SegmentedControl, type SegmentedTabItem } from '../ui/SegmentedControl';
import { RoutinesSubTab } from './RoutinesSubTab';
import { LiveSessionSubTab } from './LiveSessionSubTab';
import { TrainingHistorySubTab } from './TrainingHistorySubTab';

export type TrainingSubTab = 'routines' | 'live' | 'history';

interface TrainingModuleProps {
  role: AppRole;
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
  const [subTab, setSubTab] = useState<TrainingSubTab>(() => {
    if (requestedSubTab) {
      return !isClient && requestedSubTab.tab === 'live' ? 'routines' : requestedSubTab.tab;
    }
    return isClient && client.activeWorkout ? 'live' : 'routines';
  });

  useEffect(() => {
    if (requestedSubTab) {
      setSubTab(!isClient && requestedSubTab.tab === 'live' ? 'routines' : requestedSubTab.tab);
      scrollToTopInstant();
    }
  }, [requestedSubTab, isClient]);

  useEffect(() => {
    if (isClient && client.activeWorkout) {
      setSubTab('live');
    } else if (subTab === 'live') {
      setSubTab('routines');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id, isClient]);

  const handleSelectSubTab = (next: TrainingSubTab) => {
    if (!isClient && next === 'live') {
      setSubTab('routines');
      scrollToTopInstant();
      return;
    }
    setSubTab(next);
    scrollToTopInstant();
  };

  const activeSubTab: TrainingSubTab = !isClient && subTab === 'live' ? 'routines' : subTab;

  const handleSaveRoutine = (saved: WorkoutRoutine) => {
    if (isClient) return;
    onUpdateClientTraining((c) => {
      const exists = c.routines.some((r) => r.id === saved.id);
      return {
        ...c,
        routines: exists
          ? c.routines.map((r) => (r.id === saved.id ? saved : r))
          : [saved, ...c.routines],
      };
    });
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
    }));
  };

  const handleStartFromRoutine = (routine: WorkoutRoutine) => {
    if (!isClient) return;
    const live = buildActiveSessionFromRoutine(routine);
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

      return {
        ...c,
        routines: nextRoutines,
        activeWorkout: null,
        workoutSessions: [params.session, ...c.workoutSessions],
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

  const subTabs: Array<SegmentedTabItem<TrainingSubTab>> = isClient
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
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111113] dark:text-white">
              {isClient ? 'I miei allenamenti' : 'Allenamento'}
            </h1>
            <span className="text-[11px] sm:text-xs font-medium tabular-nums text-[#EA580C] dark:text-[#F97316]">
              {client.routines.length}{' '}
              {client.routines.length === 1 ? 'scheda' : 'schede'}
            </span>
          </div>

          <span className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93]">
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
          routines={client.routines}
          customExercises={client.customExercises}
          exerciseImages={exerciseImages}
          hasActiveWorkout={isClient && client.activeWorkout !== null}
          onStartFromRoutine={handleStartFromRoutine}
          onStartFreeWorkout={handleStartFreeWorkout}
          onResumeActiveWorkout={() => handleSelectSubTab('live')}
          onSaveRoutine={handleSaveRoutine}
          onDuplicateRoutine={handleDuplicateRoutine}
          onDeleteRoutine={handleDeleteRoutine}
          onAddCustomExercise={handleAddCustomExercise}
          onDeleteCustomExercise={handleDeleteCustomExercise}
          onSetExerciseImage={onSetExerciseImage}
        />
      )}

      {isClient && activeSubTab === 'live' && (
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
          theme={theme}
          sessions={client.workoutSessions}
          onUpdateSession={handleUpdateSession}
          onDeleteSession={handleDeleteSession}
          onGoToRoutines={() => handleSelectSubTab('routines')}
        />
      )}
    </div>
  );
}
