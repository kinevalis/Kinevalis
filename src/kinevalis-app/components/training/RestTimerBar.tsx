import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Smartphone,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import type { RestTimerAlertMode } from '../../types/training';
import {
  formatDurationClock,
  triggerRestFinishedAlert,
} from '../../utils/training';

export interface RestTimerState {
  exerciseName: string;
  totalSeconds: number;
  endTimestamp: number;
  label?: string;
}

export interface CircuitTimerConfig {
  exerciseId: string;
  exerciseName: string;
  rounds: number;
  workSeconds: number;
  restSeconds: number;
  roundRestSeconds: number;
  stations: string[];
  startedAtNonce: number;
}

type CircuitPhase = 'work' | 'rest' | 'round_rest' | 'done';

interface CircuitRuntime {
  phase: CircuitPhase;
  roundIndex: number; // 0-based
  stationIndex: number; // 0-based
  phaseTotalSeconds: number;
  phaseEndTimestamp: number;
  pausedRemainingMs: number | null;
}

interface RestTimerBarProps {
  timer: RestTimerState | null;
  circuitTimer: CircuitTimerConfig | null;
  alertMode: RestTimerAlertMode;
  onChangeAlertMode: (mode: RestTimerAlertMode) => void;
  onAdjustSeconds: (delta: number) => void;
  onSkip: () => void;
  onCloseCircuit: () => void;
  onCircuitRoundCompleted?: (exerciseId: string, roundIndex: number) => void;
  onCircuitProgressChange?: (
    status: {
      exerciseId: string;
      phase: CircuitPhase;
      roundIndex: number;
      stationIndex: number;
    } | null
  ) => void;
}

const ALERT_MODE_CYCLE: RestTimerAlertMode[] = ['both', 'sound', 'vibrate', 'visual'];

const ALERT_MODE_META: Record<
  RestTimerAlertMode,
  {
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }
> = {
  both: { label: 'Audio + Vibrazione', shortLabel: 'Audio+Vib', icon: Volume2 },
  sound: { label: 'Solo segnale acustico', shortLabel: 'Audio', icon: Bell },
  vibrate: { label: 'Solo vibrazione', shortLabel: 'Vibraz.', icon: Smartphone },
  visual: { label: 'Solo notifica visiva', shortLabel: 'Visivo', icon: BellOff },
};

function computeNextCircuitStep(
  cfg: CircuitTimerConfig,
  curr: CircuitRuntime,
  now: number
): { next: CircuitRuntime; completedRoundIndex?: number } {
  const stationCount = Math.max(1, cfg.stations.length);
  const totalRounds = Math.max(1, cfg.rounds);

  if (curr.phase === 'done') {
    return { next: curr };
  }

  if (curr.phase === 'work') {
    const isLastStation = curr.stationIndex >= stationCount - 1;
    const isLastRound = curr.roundIndex >= totalRounds - 1;

    if (isLastStation) {
      if (isLastRound) {
        return {
          next: {
            ...curr,
            phase: 'done',
            phaseTotalSeconds: 0,
            phaseEndTimestamp: now,
            pausedRemainingMs: null,
          },
          completedRoundIndex: curr.roundIndex,
        };
      }
      // Move to inter-round rest (or directly to next round work if roundRestSeconds === 0)
      if (cfg.roundRestSeconds > 0) {
        return {
          next: {
            phase: 'round_rest',
            roundIndex: curr.roundIndex,
            stationIndex: curr.stationIndex,
            phaseTotalSeconds: cfg.roundRestSeconds,
            phaseEndTimestamp: now + cfg.roundRestSeconds * 1000,
            pausedRemainingMs: null,
          },
          completedRoundIndex: curr.roundIndex,
        };
      }
      return {
        next: {
          phase: 'work',
          roundIndex: curr.roundIndex + 1,
          stationIndex: 0,
          phaseTotalSeconds: Math.max(1, cfg.workSeconds),
          phaseEndTimestamp: now + Math.max(1, cfg.workSeconds) * 1000,
          pausedRemainingMs: null,
        },
        completedRoundIndex: curr.roundIndex,
      };
    }

    // More stations left in this round
    if (cfg.restSeconds > 0) {
      return {
        next: {
          phase: 'rest',
          roundIndex: curr.roundIndex,
          stationIndex: curr.stationIndex,
          phaseTotalSeconds: cfg.restSeconds,
          phaseEndTimestamp: now + cfg.restSeconds * 1000,
          pausedRemainingMs: null,
        },
      };
    }

    return {
      next: {
        phase: 'work',
        roundIndex: curr.roundIndex,
        stationIndex: curr.stationIndex + 1,
        phaseTotalSeconds: Math.max(1, cfg.workSeconds),
        phaseEndTimestamp: now + Math.max(1, cfg.workSeconds) * 1000,
        pausedRemainingMs: null,
      },
    };
  }

  if (curr.phase === 'rest') {
    return {
      next: {
        phase: 'work',
        roundIndex: curr.roundIndex,
        stationIndex: Math.min(stationCount - 1, curr.stationIndex + 1),
        phaseTotalSeconds: Math.max(1, cfg.workSeconds),
        phaseEndTimestamp: now + Math.max(1, cfg.workSeconds) * 1000,
        pausedRemainingMs: null,
      },
    };
  }

  // phase === 'round_rest'
  return {
    next: {
      phase: 'work',
      roundIndex: curr.roundIndex + 1,
      stationIndex: 0,
      phaseTotalSeconds: Math.max(1, cfg.workSeconds),
      phaseEndTimestamp: now + Math.max(1, cfg.workSeconds) * 1000,
      pausedRemainingMs: null,
    },
  };
}

export function RestTimerBar({
  timer,
  circuitTimer,
  alertMode,
  onChangeAlertMode,
  onAdjustSeconds,
  onSkip,
  onCloseCircuit,
  onCircuitRoundCompleted,
  onCircuitProgressChange,
}: RestTimerBarProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firedForEndRef = useRef<number | null>(null);
  const [circuitState, setCircuitState] = useState<CircuitRuntime | null>(null);

  // Keep latest callbacks in refs to avoid interval restarts
  const alertModeRef = useRef(alertMode);
  alertModeRef.current = alertMode;
  const onRoundCompletedRef = useRef(onCircuitRoundCompleted);
  onRoundCompletedRef.current = onCircuitRoundCompleted;
  const onProgressChangeRef = useRef(onCircuitProgressChange);
  onProgressChangeRef.current = onCircuitProgressChange;

  // Initialize / reset circuit timer whenever a new config nonce arrives
  useEffect(() => {
    if (!circuitTimer) {
      setCircuitState(null);
      onProgressChangeRef.current?.(null);
      return;
    }
    const now = Date.now();
    const workSec = Math.max(1, circuitTimer.workSeconds);
    const initial: CircuitRuntime = {
      phase: 'work',
      roundIndex: 0,
      stationIndex: 0,
      phaseTotalSeconds: workSec,
      phaseEndTimestamp: now + workSec * 1000,
      pausedRemainingMs: null,
    };
    setCircuitState(initial);
    setNowMs(now);
  }, [circuitTimer?.exerciseId, circuitTimer?.startedAtNonce]);

  // Notify parent of active circuit station/phase
  useEffect(() => {
    if (!circuitTimer || !circuitState) {
      onProgressChangeRef.current?.(null);
      return;
    }
    onProgressChangeRef.current?.({
      exerciseId: circuitTimer.exerciseId,
      phase: circuitState.phase,
      roundIndex: circuitState.roundIndex,
      stationIndex: circuitState.stationIndex,
    });
  }, [
    circuitTimer?.exerciseId,
    circuitState?.phase,
    circuitState?.roundIndex,
    circuitState?.stationIndex,
  ]);

  // Tick loop for Rest Timer OR Circuit Timer
  useEffect(() => {
    const hasRest = Boolean(timer);
    const hasActiveCircuit =
      Boolean(circuitTimer) &&
      Boolean(circuitState) &&
      circuitState?.phase !== 'done' &&
      circuitState?.pausedRemainingMs === null;

    if (!hasRest && !hasActiveCircuit) {
      if (!hasRest) firedForEndRef.current = null;
      return;
    }

    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      if (circuitTimer && circuitState && circuitState.phase !== 'done' && circuitState.pausedRemainingMs === null) {
        if (now >= circuitState.phaseEndTimestamp) {
          const { next, completedRoundIndex } = computeNextCircuitStep(
            circuitTimer,
            circuitState,
            now
          );
          triggerRestFinishedAlert(alertModeRef.current);
          if (completedRoundIndex !== undefined) {
            onRoundCompletedRef.current?.(circuitTimer.exerciseId, completedRoundIndex);
          }
          setCircuitState(next);
        }
      }
    }, 200);

    return () => window.clearInterval(interval);
  }, [
    timer?.endTimestamp,
    circuitTimer,
    circuitState?.phase,
    circuitState?.phaseEndTimestamp,
    circuitState?.pausedRemainingMs,
  ]);

  // Classic Rest Timer completion alert
  const remainingMs = timer ? Math.max(0, timer.endTimestamp - nowMs) : 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const isFinished = timer !== null && remainingMs === 0;

  useEffect(() => {
    if (timer && isFinished && firedForEndRef.current !== timer.endTimestamp) {
      firedForEndRef.current = timer.endTimestamp;
      triggerRestFinishedAlert(alertMode);
    }
  }, [timer, isFinished, alertMode]);

  const cycleAlertMode = () => {
    const idx = ALERT_MODE_CYCLE.indexOf(alertMode);
    const next = ALERT_MODE_CYCLE[(idx + 1) % ALERT_MODE_CYCLE.length];
    onChangeAlertMode(next);
  };

  const AlertIcon = ALERT_MODE_META[alertMode].icon;

  // =========================================================================
  // CIRCUIT / INTERVAL TIMER VIEW (takes precedence when active)
  // =========================================================================
  if (circuitTimer && circuitState) {
    const stations =
      circuitTimer.stations.length > 0 ? circuitTimer.stations : ['Stazione 1'];
    const isPaused = circuitState.pausedRemainingMs !== null;
    const isDone = circuitState.phase === 'done';
    const remMs = isDone
      ? 0
      : isPaused
      ? Math.max(0, circuitState.pausedRemainingMs ?? 0)
      : Math.max(0, circuitState.phaseEndTimestamp - nowMs);
    const remSec = Math.ceil(remMs / 1000);
    const pct =
      isDone
        ? 100
        : circuitState.phaseTotalSeconds > 0
        ? Math.min(100, Math.max(0, (remSec / circuitState.phaseTotalSeconds) * 100))
        : 0;

    const currentStationName = stations[circuitState.stationIndex] ?? stations[0];
    const nextStationName =
      circuitState.phase === 'rest'
        ? stations[Math.min(stations.length - 1, circuitState.stationIndex + 1)]
        : circuitState.phase === 'round_rest'
        ? stations[0]
        : null;

    const phaseMeta: Record<
      CircuitPhase,
      { label: string; barClass: string; badgeClass: string; timeClass: string }
    > = {
      work: {
        label: 'LAVORO',
        barClass: 'bg-[#10B981]',
        badgeClass:
          'bg-[#10B981]/15 text-emerald-800 dark:text-[#34D399]',
        timeClass: 'text-slate-800 dark:text-[#FFFFFF]',
      },
      rest: {
        label: 'RECUPERO',
        barClass: 'bg-[#2563EB] dark:bg-[#3B82F6]',
        badgeClass:
          'bg-[#2563EB]/12 dark:bg-[#3B82F6]/18 text-[#1D4ED8] dark:text-[#60A5FA]',
        timeClass: 'text-blue-700 dark:text-[#60A5FA]',
      },
      round_rest: {
        label: 'PAUSA GIRO',
        barClass: 'bg-[#059669] dark:bg-[#10B981]',
        badgeClass:
          'bg-[#059669]/12 dark:bg-[#10B981]/18 text-[#047857] dark:text-[#34D399]',
        timeClass: 'text-emerald-800 dark:text-[#34D399]',
      },
      done: {
        label: 'COMPLETATO',
        barClass: 'bg-[#10B981]',
        badgeClass:
          'bg-[#10B981]/15 text-[#047857] dark:text-[#34D399]',
        timeClass: 'text-emerald-700 dark:text-[#10B981]',
      },
    };

    const meta = phaseMeta[circuitState.phase];

    const handleTogglePause = () => {
      const now = Date.now();
      setCircuitState((prev) => {
        if (!prev || prev.phase === 'done') return prev;
        if (prev.pausedRemainingMs !== null) {
          return {
            ...prev,
            phaseEndTimestamp: now + prev.pausedRemainingMs,
            pausedRemainingMs: null,
          };
        }
        return {
          ...prev,
          pausedRemainingMs: Math.max(0, prev.phaseEndTimestamp - now),
        };
      });
    };

    const handleSkipPhase = () => {
      const now = Date.now();
      setCircuitState((prev) => {
        if (!prev || prev.phase === 'done') return prev;
        const { next, completedRoundIndex } = computeNextCircuitStep(circuitTimer, prev, now);
        if (completedRoundIndex !== undefined) {
          onRoundCompletedRef.current?.(circuitTimer.exerciseId, completedRoundIndex);
        }
        return next;
      });
    };

    const handleRestart = () => {
      const now = Date.now();
      const workSec = Math.max(1, circuitTimer.workSeconds);
      setCircuitState({
        phase: 'work',
        roundIndex: 0,
        stationIndex: 0,
        phaseTotalSeconds: workSec,
        phaseEndTimestamp: now + workSec * 1000,
        pausedRemainingMs: null,
      });
    };

    return (
      <div className="fixed bottom-[62px] left-0 right-0 z-30 px-3 sm:px-5 pointer-events-none">
        <div className="max-w-2xl mx-auto pointer-events-auto rounded-xl bg-white/95 dark:bg-[#111113]/95 backdrop-blur-md border border-slate-200/90 dark:border-[#222225] overflow-hidden shadow-lg">
          {/* 3px Phase Progress Bar */}
          <div className="h-[3px] w-full bg-slate-200 dark:bg-[#222225]">
            <div
              className={`h-full transition-all duration-200 ${meta.barClass}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            {/* Left: Phase + Countdown + Station/Round */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[18px] font-bold tabular-nums leading-none ${meta.timeClass}`}
                  >
                    {isDone ? '00:00' : formatDurationClock(remSec)}
                  </span>
                  <span
                    className={`rounded-[6px] px-1.5 py-0.5 text-[10px] font-bold tracking-wide leading-none ${meta.badgeClass}`}
                  >
                    {isPaused ? 'IN PAUSA' : meta.label}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-slate-600 dark:text-[#8E8E93]">
                    Giro {Math.min(circuitTimer.rounds, circuitState.roundIndex + 1)}/
                    {circuitTimer.rounds}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate mt-1">
                  {isDone ? (
                    <span className="font-medium text-emerald-700 dark:text-[#10B981]">
                      Circuito terminato · {circuitTimer.exerciseName}
                    </span>
                  ) : nextStationName ? (
                    <span>
                      Prossima: <strong className="text-slate-800 dark:text-white">{nextStationName}</strong>
                    </span>
                  ) : (
                    <span>
                      Stazione {circuitState.stationIndex + 1}/{stations.length}:{' '}
                      <strong className="text-slate-800 dark:text-white">
                        {currentStationName}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Controls */}
            <div className="flex items-center gap-1 shrink-0 ml-auto">
              <button
                type="button"
                onClick={cycleAlertMode}
                title={`Avviso cambio fase: ${ALERT_MODE_META[alertMode].label}`}
                aria-label={`Modalità avviso: ${ALERT_MODE_META[alertMode].label}`}
                className="h-9 w-9 sm:w-auto sm:px-2 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <AlertIcon className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93]" strokeWidth={1.75} />
                <span className="hidden sm:inline">{ALERT_MODE_META[alertMode].shortLabel}</span>
              </button>

              {!isDone ? (
                <>
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    aria-label={isPaused ? 'Riprendi timer circuito' : 'Metti in pausa timer circuito'}
                    className="h-9 w-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                  >
                    {isPaused ? (
                      <Play className="w-4 h-4 fill-current" />
                    ) : (
                      <Pause className="w-4 h-4" strokeWidth={2} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleSkipPhase}
                    aria-label="Salta alla fase successiva"
                    title="Salta fase"
                    className="h-9 w-9 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleRestart}
                  aria-label="Riavvia circuito"
                  className="h-9 px-2.5 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Riavvia</span>
                </button>
              )}

              <button
                type="button"
                onClick={onCloseCircuit}
                aria-label="Chiudi timer circuito"
                className="h-9 px-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
                <span className="hidden sm:inline">Chiudi</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CLASSIC REST / HOLD TIMER VIEW
  // =========================================================================
  if (!timer) return null;

  const progressPct =
    timer.totalSeconds > 0
      ? Math.min(100, Math.max(0, (remainingSeconds / timer.totalSeconds) * 100))
      : 0;

  const activeLabel = timer.label ?? 'Recupero';
  const finishedLabel =
    timer.label === 'Tenuta' ? 'Tenuta completata' : 'Recupero terminato';

  return (
    <div className="fixed bottom-[62px] left-0 right-0 z-30 px-3 sm:px-5 pointer-events-none">
      <div className="max-w-2xl mx-auto pointer-events-auto rounded-xl bg-white/95 dark:bg-[#111113]/95 backdrop-blur-md border border-slate-200/90 dark:border-[#222225] overflow-hidden">
        {/* 2px Progress Bar */}
        <div className="h-[2px] w-full bg-slate-200 dark:bg-[#222225]">
          <div
            className={`h-full transition-all duration-200 ${
              isFinished ? 'bg-[#10B981] w-full' : 'bg-[#EA580C] dark:bg-[#F97316]'
            }`}
            style={isFinished ? undefined : { width: `${progressPct}%` }}
          />
        </div>

        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Countdown + Exercise */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Timer
              className={`w-4 h-4 shrink-0 ${
                isFinished ? 'text-emerald-700 dark:text-[#10B981]' : 'text-orange-800 dark:text-[#F97316]'
              }`}
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-[16px] font-semibold tabular-nums leading-none ${
                    isFinished ? 'text-emerald-700 dark:text-[#10B981]' : 'text-slate-800 dark:text-[#FFFFFF]'
                  }`}
                >
                  {isFinished ? '00:00' : formatDurationClock(remainingSeconds)}
                </span>
                <span className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] truncate">
                  {isFinished ? finishedLabel : activeLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate mt-0.5">
                {timer.exerciseName}
              </div>
            </div>
          </div>

          {/* Right: Alert mode + -15s / +15s / Salta */}
          <div className="flex items-center gap-1 shrink-0 ml-auto">
            <button
              type="button"
              onClick={cycleAlertMode}
              title={`Avviso fine recupero: ${ALERT_MODE_META[alertMode].label}`}
              aria-label={`Modalità avviso: ${ALERT_MODE_META[alertMode].label}`}
              className="h-8 px-2 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <AlertIcon className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93]" strokeWidth={1.75} />
              <span className="hidden sm:inline">{ALERT_MODE_META[alertMode].shortLabel}</span>
            </button>

            {!isFinished && (
              <>
                <button
                  type="button"
                  onClick={() => onAdjustSeconds(-15)}
                  className="h-8 px-2 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[12px] tabular-nums font-medium cursor-pointer"
                >
                  -15s
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustSeconds(15)}
                  className="h-8 px-2 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[12px] tabular-nums font-medium cursor-pointer"
                >
                  +15s
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onSkip}
              className="h-8 px-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {isFinished ? <X className="w-3.5 h-3.5" strokeWidth={1.75} /> : null}
              <span>{isFinished ? 'Chiudi' : 'Salta'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
