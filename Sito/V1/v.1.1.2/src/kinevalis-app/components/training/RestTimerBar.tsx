import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Smartphone, Timer, Volume2, X } from 'lucide-react';
import type { RestTimerAlertMode } from '../../types/training';
import {
  formatDurationClock,
  triggerRestFinishedAlert,
} from '../../utils/training';

export interface RestTimerState {
  exerciseName: string;
  totalSeconds: number;
  endTimestamp: number;
}

interface RestTimerBarProps {
  timer: RestTimerState | null;
  alertMode: RestTimerAlertMode;
  onChangeAlertMode: (mode: RestTimerAlertMode) => void;
  onAdjustSeconds: (delta: number) => void;
  onSkip: () => void;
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

export function RestTimerBar({
  timer,
  alertMode,
  onChangeAlertMode,
  onAdjustSeconds,
  onSkip,
}: RestTimerBarProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firedForEndRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timer) {
      firedForEndRef.current = null;
      return;
    }
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(interval);
  }, [timer?.endTimestamp]);

  const remainingMs = timer ? Math.max(0, timer.endTimestamp - nowMs) : 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const isFinished = timer !== null && remainingMs === 0;

  useEffect(() => {
    if (timer && isFinished && firedForEndRef.current !== timer.endTimestamp) {
      firedForEndRef.current = timer.endTimestamp;
      triggerRestFinishedAlert(alertMode);
    }
  }, [timer, isFinished, alertMode]);

  if (!timer) return null;

  const progressPct =
    timer.totalSeconds > 0
      ? Math.min(100, Math.max(0, (remainingSeconds / timer.totalSeconds) * 100))
      : 0;

  const cycleAlertMode = () => {
    const idx = ALERT_MODE_CYCLE.indexOf(alertMode);
    const next = ALERT_MODE_CYCLE[(idx + 1) % ALERT_MODE_CYCLE.length];
    onChangeAlertMode(next);
  };

  const AlertIcon = ALERT_MODE_META[alertMode].icon;

  return (
    <div className="fixed bottom-[62px] left-0 right-0 z-30 px-3 sm:px-5 pointer-events-none">
      <div className="max-w-2xl mx-auto pointer-events-auto rounded-xl bg-white/95 dark:bg-[#111113]/95 backdrop-blur-md border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        {/* 2px Progress Bar */}
        <div className="h-[2px] w-full bg-[#E5E5EA] dark:bg-[#222225]">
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
                isFinished ? 'text-[#10B981]' : 'text-[#EA580C] dark:text-[#F97316]'
              }`}
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-[16px] font-semibold tabular-nums leading-none ${
                    isFinished ? 'text-[#10B981]' : 'text-[#111113] dark:text-[#FFFFFF]'
                  }`}
                >
                  {isFinished ? '00:00' : formatDurationClock(remainingSeconds)}
                </span>
                <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] truncate">
                  {isFinished ? 'Recupero terminato' : 'Recupero'}
                </span>
              </div>
              <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] truncate mt-0.5">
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
              className="h-8 px-2 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <AlertIcon className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93]" strokeWidth={1.75} />
              <span className="hidden sm:inline">{ALERT_MODE_META[alertMode].shortLabel}</span>
            </button>

            {!isFinished && (
              <>
                <button
                  type="button"
                  onClick={() => onAdjustSeconds(-15)}
                  className="h-8 px-2 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF] text-[12px] tabular-nums font-medium cursor-pointer"
                >
                  -15s
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustSeconds(15)}
                  className="h-8 px-2 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF] text-[12px] tabular-nums font-medium cursor-pointer"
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
