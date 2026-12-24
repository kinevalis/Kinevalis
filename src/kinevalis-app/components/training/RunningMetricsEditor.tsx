import React, { useRef } from 'react';
import { Calculator } from 'lucide-react';
import {
  computeDurationAndSpeedFromPace,
  computePaceAndDurationFromSpeed,
  computePaceAndSpeed,
  parseDurationToSeconds,
  parsePaceToSecondsPerKm,
  parsePositiveDecimal,
} from '../../utils/runningMetrics';

export interface RunningMetricsValue {
  distanceKm: string;
  durationText: string;
  paceMinPerKm: string;
  avgSpeedKmh: string;
  avgHrBpm: string;
  maxHrBpm: string;
  elevationGainM: string;
  rpe: string;
}

interface RunningMetricsEditorProps {
  value: RunningMetricsValue;
  onChange: (next: RunningMetricsValue) => void;
  mode?: 'target' | 'log';
  readOnly?: boolean;
  compact?: boolean;
}

type AutoDriver = 'duration' | 'pace' | 'speed';

function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  const parts = cleaned.split(/[.,]/);
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function sanitizeClockInput(raw: string): string {
  return raw.replace(/[^0-9:]/g, '').slice(0, 8);
}

function sanitizeIntegerInput(raw: string, maxLen = 4): string {
  return raw.replace(/\D/g, '').slice(0, maxLen);
}

export function RunningMetricsEditor({
  value,
  onChange,
  mode = 'log',
  readOnly = false,
  compact = false,
}: RunningMetricsEditorProps) {
  const lastDriverRef = useRef<AutoDriver>('duration');

  const handleDistanceChange = (raw: string) => {
    const distanceKm = sanitizeDecimalInput(raw);
    const next: RunningMetricsValue = { ...value, distanceKm };
    const distNum = parsePositiveDecimal(distanceKm);

    if (distNum) {
      const durSecs = parseDurationToSeconds(next.durationText);
      const paceSecs = parsePaceToSecondsPerKm(next.paceMinPerKm);
      const speedNum = parsePositiveDecimal(next.avgSpeedKmh);

      if (lastDriverRef.current === 'pace' && paceSecs) {
        const calc = computeDurationAndSpeedFromPace(distNum, paceSecs);
        if (calc) {
          next.durationText = calc.durationText;
          next.avgSpeedKmh = calc.avgSpeedKmh;
        }
      } else if (lastDriverRef.current === 'speed' && speedNum) {
        const calc = computePaceAndDurationFromSpeed(distNum, speedNum);
        if (calc) {
          next.paceMinPerKm = calc.paceMinPerKm;
          if (calc.durationText) next.durationText = calc.durationText;
        }
      } else if (durSecs) {
        const calc = computePaceAndSpeed(distNum, durSecs);
        if (calc) {
          next.paceMinPerKm = calc.paceMinPerKm;
          next.avgSpeedKmh = calc.avgSpeedKmh;
        }
      } else if (paceSecs) {
        const calc = computeDurationAndSpeedFromPace(distNum, paceSecs);
        if (calc) {
          next.durationText = calc.durationText;
          next.avgSpeedKmh = calc.avgSpeedKmh;
        }
      }
    }

    onChange(next);
  };

  const handleDurationChange = (raw: string) => {
    lastDriverRef.current = 'duration';
    const durationText = sanitizeClockInput(raw);
    const next: RunningMetricsValue = { ...value, durationText };
    const distNum = parsePositiveDecimal(next.distanceKm);
    const durSecs = parseDurationToSeconds(durationText);

    if (distNum && durSecs) {
      const calc = computePaceAndSpeed(distNum, durSecs);
      if (calc) {
        next.paceMinPerKm = calc.paceMinPerKm;
        next.avgSpeedKmh = calc.avgSpeedKmh;
      }
    }

    onChange(next);
  };

  const handlePaceChange = (raw: string) => {
    lastDriverRef.current = 'pace';
    const paceMinPerKm = sanitizeClockInput(raw);
    const next: RunningMetricsValue = { ...value, paceMinPerKm };
    const distNum = parsePositiveDecimal(next.distanceKm);
    const paceSecs = parsePaceToSecondsPerKm(paceMinPerKm);

    if (paceSecs) {
      if (distNum) {
        const calc = computeDurationAndSpeedFromPace(distNum, paceSecs);
        if (calc) {
          next.durationText = calc.durationText;
          next.avgSpeedKmh = calc.avgSpeedKmh;
        }
      } else {
        next.avgSpeedKmh = (3600 / paceSecs).toFixed(1);
      }
    }

    onChange(next);
  };

  const handleSpeedChange = (raw: string) => {
    lastDriverRef.current = 'speed';
    const avgSpeedKmh = sanitizeDecimalInput(raw);
    const next: RunningMetricsValue = { ...value, avgSpeedKmh };
    const distNum = parsePositiveDecimal(next.distanceKm);
    const speedNum = parsePositiveDecimal(avgSpeedKmh);

    if (speedNum) {
      const calc = computePaceAndDurationFromSpeed(distNum, speedNum);
      if (calc) {
        next.paceMinPerKm = calc.paceMinPerKm;
        if (calc.durationText) next.durationText = calc.durationText;
      }
    }

    onChange(next);
  };

  const inputClass = `w-full min-w-0 box-border ${
    compact ? 'h-9 text-[12px]' : 'h-10 text-[13px]'
  } px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] focus:border-[#059669] dark:focus:border-[#10B981] focus:bg-white dark:focus:bg-[#111113] font-medium tabular-nums text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors disabled:opacity-60`;

  const labelClass =
    'block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1 truncate';

  const hasAutoPreview = Boolean(
    value.distanceKm && (value.paceMinPerKm || value.avgSpeedKmh || value.durationText)
  );

  return (
    <div className="w-full min-w-0 space-y-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full min-w-0">
        <div className="min-w-0">
          <label className={labelClass}>
            {mode === 'target' ? 'Distanza target (km)' : 'Distanza (km)'}
          </label>
          <input
            type="text"
            inputMode="decimal"
            disabled={readOnly}
            value={value.distanceKm}
            onChange={(e) => handleDistanceChange(e.target.value)}
            placeholder="es. 10.0"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>
            {mode === 'target' ? 'Durata (hh:mm:ss)' : 'Durata (mm:ss / hh:mm:ss)'}
          </label>
          <input
            type="text"
            inputMode="numeric"
            disabled={readOnly}
            value={value.durationText}
            onChange={(e) => handleDurationChange(e.target.value)}
            placeholder="es. 50:00"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>Passo medio (min/km)</label>
          <input
            type="text"
            inputMode="numeric"
            disabled={readOnly}
            value={value.paceMinPerKm}
            onChange={(e) => handlePaceChange(e.target.value)}
            placeholder="es. 5:00"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>Velocità media (km/h)</label>
          <input
            type="text"
            inputMode="decimal"
            disabled={readOnly}
            value={value.avgSpeedKmh}
            onChange={(e) => handleSpeedChange(e.target.value)}
            placeholder="es. 12.0"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>FC media (bpm, opz.)</label>
          <input
            type="text"
            inputMode="numeric"
            disabled={readOnly}
            value={value.avgHrBpm}
            onChange={(e) =>
              onChange({ ...value, avgHrBpm: sanitizeIntegerInput(e.target.value, 3) })
            }
            placeholder="es. 152"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>FC max (bpm, opz.)</label>
          <input
            type="text"
            inputMode="numeric"
            disabled={readOnly}
            value={value.maxHrBpm}
            onChange={(e) =>
              onChange({ ...value, maxHrBpm: sanitizeIntegerInput(e.target.value, 3) })
            }
            placeholder="es. 176"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>Dislivello (m D+)</label>
          <input
            type="text"
            inputMode="numeric"
            disabled={readOnly}
            value={value.elevationGainM}
            onChange={(e) =>
              onChange({
                ...value,
                elevationGainM: sanitizeIntegerInput(e.target.value, 5),
              })
            }
            placeholder="es. 120"
            className={inputClass}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass}>RPE (1–10)</label>
          <input
            type="text"
            inputMode="decimal"
            disabled={readOnly}
            value={value.rpe}
            onChange={(e) =>
              onChange({
                ...value,
                rpe: sanitizeDecimalInput(e.target.value).slice(0, 4),
              })
            }
            placeholder="es. 7"
            className={inputClass}
          />
        </div>
      </div>

      {hasAutoPreview && (
        <div className="w-full min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1.5 rounded-[8px] bg-emerald-50/80 dark:bg-[#10B981]/10 border border-emerald-200/80 dark:border-[#10B981]/25 text-[11px] font-medium text-emerald-800 dark:text-[#10B981]">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Calculator strokeWidth={1.9} className="w-3.5 h-3.5" />
            Calcolo automatico:
          </span>
          {value.distanceKm && <span className="tabular-nums">{value.distanceKm} km</span>}
          {value.durationText && <span className="tabular-nums">· {value.durationText}</span>}
          {value.paceMinPerKm && (
            <span className="tabular-nums">· {value.paceMinPerKm} min/km</span>
          )}
          {value.avgSpeedKmh && (
            <span className="tabular-nums">· {value.avgSpeedKmh} km/h</span>
          )}
        </div>
      )}
    </div>
  );
}
