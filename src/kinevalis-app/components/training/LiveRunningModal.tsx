import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Bluetooth,
  BluetoothConnected,
  CheckCircle2,
  Gauge,
  Heart,
  MapPin,
  Mountain,
  Pause,
  Play,
  Square,
  Timer,
  X,
} from 'lucide-react';
import type { RunningLog } from '../../types/training';
import {
  computePaceAndSpeed,
  formatSecondsToDuration,
  haversineDistanceMeters,
} from '../../utils/runningMetrics';

interface LiveRunningModalProps {
  open: boolean;
  sessionTitle: string;
  targetSummary?: string;
  onClose: () => void;
  onSaveRun: (log: RunningLog) => void;
}

type RunStatus = 'ready' | 'running' | 'paused';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

type NavigatorWithExtras = Omit<Navigator, 'wakeLock'> & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
  bluetooth?: {
    requestDevice: (options: {
      filters?: Array<{ services?: Array<string | number> }>;
      optionalServices?: Array<string | number>;
    }) => Promise<BluetoothDeviceLike>;
  };
};

interface BluetoothDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (service: string | number) => Promise<{
        getCharacteristic: (char: string | number) => Promise<BluetoothCharacteristicLike>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

interface BluetoothCharacteristicLike {
  value?: DataView;
  startNotifications: () => Promise<unknown>;
  stopNotifications?: () => Promise<unknown>;
  addEventListener: (event: string, listener: (ev: Event) => void) => void;
  removeEventListener: (event: string, listener: (ev: Event) => void) => void;
}

const MAX_GPS_ACCURACY_METERS = 25;
const MIN_MOVEMENT_METERS = 3;
const MAX_SINGLE_JUMP_METERS = 120;
const MIN_ALTITUDE_STEP_METERS = 2;

export function LiveRunningModal({
  open,
  sessionTitle,
  targetSummary,
  onClose,
  onSaveRun,
}: LiveRunningModalProps) {
  const [status, setStatus] = useState<RunStatus>('ready');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [elevationGainM, setElevationGainM] = useState(0);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsState, setGpsState] = useState<'idle' | 'searching' | 'locked' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // Web Bluetooth Heart Rate state
  const bluetoothSupported =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as NavigatorWithExtras).bluetooth);
  const [bleConnecting, setBleConnecting] = useState(false);
  const [bleDeviceName, setBleDeviceName] = useState<string | null>(null);
  const [bleError, setBleError] = useState<string | null>(null);
  const [currentHr, setCurrentHr] = useState<number | null>(null);
  const [avgHr, setAvgHr] = useState<number | null>(null);
  const [maxHr, setMaxHr] = useState<number | null>(null);

  // Optional RPE on finish
  const [rpeInput, setRpeInput] = useState('');
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);

  // Refs for accurate timer & sensor accumulation
  const statusRef = useRef<RunStatus>('ready');
  statusRef.current = status;

  const accumulatedMsRef = useRef(0);
  const lastStartedMsRef = useRef<number | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastValidCoordRef = useRef<{ lat: number; lon: number } | null>(null);
  const lastValidAltRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const hrSumRef = useRef(0);
  const hrCountRef = useRef(0);
  const maxHrRef = useRef(0);

  const bleDeviceRef = useRef<BluetoothDeviceLike | null>(null);
  const bleCharRef = useRef<BluetoothCharacteristicLike | null>(null);
  const bleListenerRef = useRef<((ev: Event) => void) | null>(null);
  const bleDisconnectListenerRef = useRef<(() => void) | null>(null);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    setWakeLockActive(false);
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors
      }
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    const nav = navigator as NavigatorWithExtras;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;
    try {
      const sentinel = await nav.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const disconnectBle = useCallback(() => {
    try {
      if (bleCharRef.current && bleListenerRef.current) {
        bleCharRef.current.removeEventListener(
          'characteristicvaluechanged',
          bleListenerRef.current
        );
        void bleCharRef.current.stopNotifications?.().catch(() => {});
      }
      if (bleDeviceRef.current && bleDisconnectListenerRef.current) {
        bleDeviceRef.current.removeEventListener(
          'gattserverdisconnected',
          bleDisconnectListenerRef.current
        );
      }
      if (bleDeviceRef.current?.gatt?.connected) {
        bleDeviceRef.current.gatt.disconnect();
      }
    } catch {
      // Ignore BLE cleanup errors
    }
    bleCharRef.current = null;
    bleListenerRef.current = null;
    bleDisconnectListenerRef.current = null;
    bleDeviceRef.current = null;
    setBleDeviceName(null);
    setCurrentHr(null);
  }, []);

  const startGpsWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState('error');
      setGpsMessage('Geolocalizzazione GPS non supportata su questo dispositivo.');
      return;
    }

    stopGpsWatch();
    setGpsState('searching');
    setGpsMessage(null);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, altitude, altitudeAccuracy } = pos.coords;
        if (Number.isFinite(accuracy)) {
          setGpsAccuracy(Math.round(accuracy));
        }

        // Strict GPS noise filter: discard readings with accuracy > 25m
        if (!Number.isFinite(accuracy) || accuracy > MAX_GPS_ACCURACY_METERS) {
          setGpsState('searching');
          return;
        }

        setGpsState('locked');
        setGpsMessage(null);

        if (statusRef.current !== 'running') {
          lastValidCoordRef.current = { lat: latitude, lon: longitude };
          if (
            typeof altitude === 'number' &&
            Number.isFinite(altitude) &&
            (altitudeAccuracy === null || altitudeAccuracy === undefined || altitudeAccuracy <= 30)
          ) {
            lastValidAltRef.current = altitude;
          }
          return;
        }

        if (lastValidCoordRef.current) {
          const deltaM = haversineDistanceMeters(
            lastValidCoordRef.current.lat,
            lastValidCoordRef.current.lon,
            latitude,
            longitude
          );

          // Ignore stationary jitter < 3m and implausible GPS jumps > 120m
          if (deltaM >= MIN_MOVEMENT_METERS && deltaM <= MAX_SINGLE_JUMP_METERS) {
            setDistanceMeters((prev) => prev + deltaM);
            lastValidCoordRef.current = { lat: latitude, lon: longitude };
          } else if (deltaM > MAX_SINGLE_JUMP_METERS) {
            // Re-anchor without adding jump distance
            lastValidCoordRef.current = { lat: latitude, lon: longitude };
          }
        } else {
          lastValidCoordRef.current = { lat: latitude, lon: longitude };
        }

        // Positive elevation gain tracking with hysteresis
        if (
          typeof altitude === 'number' &&
          Number.isFinite(altitude) &&
          (altitudeAccuracy === null || altitudeAccuracy === undefined || altitudeAccuracy <= 30)
        ) {
          if (lastValidAltRef.current !== null) {
            const altDiff = altitude - lastValidAltRef.current;
            if (altDiff >= MIN_ALTITUDE_STEP_METERS && altDiff < 60) {
              setElevationGainM((prev) => prev + altDiff);
              lastValidAltRef.current = altitude;
            } else if (altDiff <= -MIN_ALTITUDE_STEP_METERS) {
              lastValidAltRef.current = altitude;
            }
          } else {
            lastValidAltRef.current = altitude;
          }
        }
      },
      (err) => {
        setGpsState('error');
        if (err.code === err.PERMISSION_DENIED) {
          setGpsMessage(
            'Permesso posizione negato. Abilita il GPS dal browser per misurare distanza e passo.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsMessage('Segnale GPS non disponibile. Spostati all’aperto.');
        } else {
          setGpsMessage('Ricerca segnale GPS in corso...');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      }
    );
  }, [stopGpsWatch]);

  // Reset state whenever modal opens/closes
  useEffect(() => {
    if (!open) {
      stopGpsWatch();
      disconnectBle();
      void releaseWakeLock();
      setStatus('ready');
      setElapsedSeconds(0);
      setDistanceMeters(0);
      setElevationGainM(0);
      setGpsAccuracy(null);
      setGpsState('idle');
      setGpsMessage(null);
      setBleError(null);
      setAvgHr(null);
      setMaxHr(null);
      setRpeInput('');
      setShowFinishConfirm(false);
      accumulatedMsRef.current = 0;
      lastStartedMsRef.current = null;
      lastValidCoordRef.current = null;
      lastValidAltRef.current = null;
      hrSumRef.current = 0;
      hrCountRef.current = 0;
      maxHrRef.current = 0;
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      stopGpsWatch();
      disconnectBle();
      void releaseWakeLock();
    };
  }, [open, stopGpsWatch, disconnectBle, releaseWakeLock]);

  // Live timer ticker (drift-free using Date.now)
  useEffect(() => {
    if (!open || status !== 'running') return undefined;
    const tick = () => {
      const activeMs =
        lastStartedMsRef.current !== null ? Date.now() - lastStartedMsRef.current : 0;
      setElapsedSeconds(Math.floor((accumulatedMsRef.current + activeMs) / 1000));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [open, status]);

  // Re-acquire Wake Lock when returning to foreground while running
  useEffect(() => {
    if (!open || status !== 'running') return undefined;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && statusRef.current === 'running') {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [open, status, acquireWakeLock]);

  const handleStartOrResume = () => {
    lastStartedMsRef.current = Date.now();
    lastValidCoordRef.current = null;
    setStatus('running');
    setShowFinishConfirm(false);
    startGpsWatch();
    void acquireWakeLock();
  };

  const handlePause = () => {
    if (lastStartedMsRef.current !== null) {
      accumulatedMsRef.current += Date.now() - lastStartedMsRef.current;
      lastStartedMsRef.current = null;
      setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000));
    }
    setStatus('paused');
    void releaseWakeLock();
  };

  const handleConnectBleHr = async () => {
    const nav = navigator as NavigatorWithExtras;
    if (!nav.bluetooth || bleConnecting) return;

    setBleError(null);
    setBleConnecting(true);
    try {
      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: ['heart_rate'] }],
      });

      if (!device.gatt) {
        throw new Error('Dispositivo Bluetooth non compatibile con profilo cardio GATT.');
      }

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService('heart_rate');
      const characteristic = await service.getCharacteristic('heart_rate_measurement');

      const handleHrChange = (event: Event) => {
        const target = event.target as unknown as BluetoothCharacteristicLike;
        const view = target?.value;
        if (!view || view.byteLength < 2) return;
        const flags = view.getUint8(0);
        const is16Bit = (flags & 0x01) !== 0;
        const bpm =
          is16Bit && view.byteLength >= 3 ? view.getUint16(1, true) : view.getUint8(1);
        if (bpm < 30 || bpm > 240) return;

        setCurrentHr(bpm);
        if (statusRef.current === 'running') {
          hrSumRef.current += bpm;
          hrCountRef.current += 1;
          if (bpm > maxHrRef.current) {
            maxHrRef.current = bpm;
            setMaxHr(bpm);
          }
          setAvgHr(Math.round(hrSumRef.current / hrCountRef.current));
        }
      };

      const handleDisconnect = () => {
        setBleDeviceName(null);
        setCurrentHr(null);
      };

      characteristic.addEventListener('characteristicvaluechanged', handleHrChange);
      device.addEventListener('gattserverdisconnected', handleDisconnect);
      await characteristic.startNotifications();

      bleDeviceRef.current = device;
      bleCharRef.current = characteristic;
      bleListenerRef.current = handleHrChange;
      bleDisconnectListenerRef.current = handleDisconnect;
      setBleDeviceName(device.name?.trim() || 'Sensore Cardio BLE');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!/cancel|aborted/i.test(msg)) {
        setBleError(
          'Impossibile connettere il sensore cardio Bluetooth. Assicurati che sia in modalità trasmissione FC.'
        );
      }
    } finally {
      setBleConnecting(false);
    }
  };

  const handleConfirmFinishAndSave = () => {
    const finalMs =
      accumulatedMsRef.current +
      (status === 'running' && lastStartedMsRef.current !== null
        ? Date.now() - lastStartedMsRef.current
        : 0);
    const totalSeconds = Math.max(1, Math.round(finalMs / 1000));
    const distKmNum = distanceMeters / 1000;
    const computed =
      distKmNum > 0.01 && totalSeconds > 0
        ? computePaceAndSpeed(distKmNum, totalSeconds)
        : null;

    const finalAvgHr =
      hrCountRef.current > 0
        ? Math.round(hrSumRef.current / hrCountRef.current)
        : currentHr;
    const finalMaxHr =
      maxHrRef.current > 0 ? maxHrRef.current : currentHr;

    const log: RunningLog = {
      distanceKm: distKmNum >= 0.01 ? distKmNum.toFixed(2) : '',
      durationSeconds: totalSeconds,
      durationText: formatSecondsToDuration(totalSeconds),
      paceMinPerKm: computed?.paceMinPerKm ?? '',
      avgSpeedKmh: computed?.avgSpeedKmh ?? '',
      elevationGainM: elevationGainM >= 1 ? String(Math.round(elevationGainM)) : '',
      ...(finalAvgHr ? { avgHrBpm: String(finalAvgHr) } : {}),
      ...(finalMaxHr ? { maxHrBpm: String(finalMaxHr) } : {}),
      ...(rpeInput.trim() ? { rpe: rpeInput.trim() } : {}),
      source: 'gps_live',
    };

    stopGpsWatch();
    disconnectBle();
    void releaseWakeLock();
    onSaveRun(log);
  };

  if (!open || typeof document === 'undefined') return null;

  const distanceKmNum = distanceMeters / 1000;
  const liveComputed =
    distanceKmNum >= 0.02 && elapsedSeconds >= 5
      ? computePaceAndSpeed(distanceKmNum, elapsedSeconds)
      : null;

  const canStop = status === 'running' || status === 'paused' || elapsedSeconds > 0;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-running-modal-title"
    >
      <div className="w-full max-w-[480px] max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-xl overflow-hidden">
        {/* Top Bar */}
        <div className="px-4 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-[#10B981]" />
              <h2
                id="live-running-modal-title"
                className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white truncate"
              >
                Corsa Live · {sessionTitle}
              </h2>
            </div>
            {targetSummary && (
              <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] truncate mt-0.5">
                Target: {targetSummary}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (status === 'running') {
                handlePause();
                setShowFinishConfirm(true);
              } else {
                onClose();
              }
            }}
            aria-label="Chiudi Corsa Live"
            className="h-8 w-8 rounded-lg text-slate-500 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Status Row: GPS & WakeLock */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] font-semibold ${
                gpsState === 'locked'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                  : gpsState === 'error'
                  ? 'bg-red-50 text-red-700 dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
                  : 'bg-slate-100 text-slate-600 dark:bg-[#1C1C1E] dark:text-[#8E8E93]'
              }`}
            >
              <MapPin strokeWidth={1.9} className="w-3.5 h-3.5" />
              {gpsState === 'locked'
                ? `GPS attivo (±${gpsAccuracy ?? '?'}m)`
                : gpsState === 'searching'
                ? `Ricerca GPS${gpsAccuracy ? ` (±${gpsAccuracy}m)` : '...'}`
                : gpsState === 'error'
                ? 'GPS non attivo'
                : 'GPS pronto'}
            </span>

            {wakeLockActive && (
              <span className="text-[11px] font-medium text-emerald-700 dark:text-[#10B981]">
                Schermo sempre attivo
              </span>
            )}
          </div>

          {gpsMessage && (
            <div className="rounded-[10px] border border-amber-300/80 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2 text-[12px] text-amber-800 dark:text-amber-300">
              {gpsMessage}
            </div>
          )}

          {/* Primary Clock */}
          <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#27272A] py-5 px-4 text-center">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8E8E93] mb-1">
              <Timer strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>Durata</span>
            </div>
            <div className="text-[40px] sm:text-[46px] font-bold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
              {formatSecondsToDuration(elapsedSeconds, true)}
            </div>
          </div>

          {/* Live Metrics Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#27272A] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                <Activity strokeWidth={1.75} className="w-3.5 h-3.5 text-emerald-600 dark:text-[#10B981]" />
                <span>Distanza</span>
              </div>
              <div className="mt-1 text-[22px] font-bold tabular-nums text-slate-900 dark:text-white">
                {distanceKmNum.toFixed(2)}{' '}
                <span className="text-[12px] font-medium text-slate-500 dark:text-[#8E8E93]">
                  km
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#27272A] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                <Gauge strokeWidth={1.75} className="w-3.5 h-3.5 text-emerald-600 dark:text-[#10B981]" />
                <span>Passo medio</span>
              </div>
              <div className="mt-1 text-[22px] font-bold tabular-nums text-slate-900 dark:text-white">
                {liveComputed?.paceMinPerKm ?? '--:--'}{' '}
                <span className="text-[12px] font-medium text-slate-500 dark:text-[#8E8E93]">
                  /km
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#27272A] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                <Gauge strokeWidth={1.75} className="w-3.5 h-3.5 text-blue-600 dark:text-[#3B82F6]" />
                <span>Velocità media</span>
              </div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-slate-900 dark:text-white">
                {liveComputed?.avgSpeedKmh ?? '0.0'}{' '}
                <span className="text-[12px] font-medium text-slate-500 dark:text-[#8E8E93]">
                  km/h
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#27272A] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#8E8E93]">
                <Mountain strokeWidth={1.75} className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Dislivello D+</span>
              </div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-slate-900 dark:text-white">
                {Math.round(elevationGainM)}{' '}
                <span className="text-[12px] font-medium text-slate-500 dark:text-[#8E8E93]">
                  m
                </span>
              </div>
            </div>
          </div>

          {/* Web Bluetooth Heart Rate Section (gracefully hidden on unsupported browsers like iOS Safari) */}
          {bluetoothSupported && (
            <div className="rounded-xl border border-slate-200/90 dark:border-[#27272A] bg-[#F5F7FA] dark:bg-[#18181B] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Heart
                    strokeWidth={1.9}
                    className={`w-4 h-4 shrink-0 ${
                      currentHr
                        ? 'text-rose-600 dark:text-rose-400 animate-pulse'
                        : 'text-slate-500 dark:text-[#8E8E93]'
                    }`}
                  />
                  <span className="text-[12px] font-semibold text-slate-800 dark:text-white truncate">
                    {bleDeviceName ? bleDeviceName : 'Cardiofrequenzimetro Bluetooth'}
                  </span>
                </div>

                {bleDeviceName ? (
                  <button
                    type="button"
                    onClick={disconnectBle}
                    className="h-7 px-2.5 rounded-[8px] border border-slate-200 dark:border-[#2C2C2E] bg-white dark:bg-[#111113] text-[11px] font-medium text-slate-700 dark:text-[#E5E5EA] hover:text-red-600 dark:hover:text-[#EF4444] transition-colors cursor-pointer shrink-0"
                  >
                    Disconnetti
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={bleConnecting}
                    onClick={() => void handleConnectBleHr()}
                    className="h-8 px-3 rounded-[9px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Bluetooth strokeWidth={1.9} className="w-3.5 h-3.5" />
                    <span>
                      {bleConnecting ? 'Ricerca...' : 'Connetti Fascia / Watch Cardio'}
                    </span>
                  </button>
                )}
              </div>

              {bleDeviceName && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-[#27272A] px-2.5 py-1.5 text-center">
                    <div className="text-[10px] font-medium text-slate-500 dark:text-[#8E8E93]">
                      Live
                    </div>
                    <div className="text-[15px] font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {currentHr ?? '--'}{' '}
                      <span className="text-[10px] font-normal">bpm</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-[#27272A] px-2.5 py-1.5 text-center">
                    <div className="text-[10px] font-medium text-slate-500 dark:text-[#8E8E93]">
                      FC media
                    </div>
                    <div className="text-[15px] font-bold tabular-nums text-slate-800 dark:text-white">
                      {avgHr ?? '--'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-[#27272A] px-2.5 py-1.5 text-center">
                    <div className="text-[10px] font-medium text-slate-500 dark:text-[#8E8E93]">
                      FC max
                    </div>
                    <div className="text-[15px] font-bold tabular-nums text-slate-800 dark:text-white">
                      {maxHr ?? '--'}
                    </div>
                  </div>
                </div>
              )}

              {!bleDeviceName && !bleError && (
                <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] flex items-center gap-1.5">
                  <BluetoothConnected strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Compatibile con fasce Polar, Garmin, Coospo e smartwatch con trasmissione FC Bluetooth.
                  </span>
                </p>
              )}

              {bleError && (
                <p className="text-[11px] font-medium text-red-700 dark:text-[#EF4444]">
                  {bleError}
                </p>
              )}
            </div>
          )}

          {/* Finish & Save Confirmation Panel */}
          {showFinishConfirm && (
            <div className="rounded-xl border border-emerald-300/90 dark:border-[#10B981]/35 bg-emerald-50/70 dark:bg-[#10B981]/10 p-3.5 space-y-3">
              <div className="text-[12px] font-semibold text-emerald-900 dark:text-[#10B981]">
                Conferma e salva la Corsa Live nella seduta
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                  RPE percepito (1–10, opzionale)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={rpeInput}
                  onChange={(e) =>
                    setRpeInput(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 4))
                  }
                  placeholder="es. 7"
                  className="w-full h-9 px-3 rounded-[9px] bg-white dark:bg-[#111113] border border-slate-200 dark:border-[#2C2C2E] text-[13px] font-medium tabular-nums text-slate-800 dark:text-white focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowFinishConfirm(false)}
                  className="h-9 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-slate-200 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-700 dark:text-white cursor-pointer"
                >
                  Continua
                </button>
                <button
                  type="button"
                  onClick={handleConfirmFinishAndSave}
                  className="h-9 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 strokeWidth={2} className="w-4 h-4" />
                  <span>Salva corsa</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-4 py-3.5 border-t border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA]/80 dark:bg-[#141416] flex items-center gap-2.5 shrink-0">
          {status === 'ready' && (
            <button
              type="button"
              onClick={handleStartOrResume}
              className="flex-1 h-11 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play strokeWidth={2} className="w-4 h-4 fill-current" />
              <span>Avvia Corsa Live</span>
            </button>
          )}

          {status === 'running' && (
            <>
              <button
                type="button"
                onClick={handlePause}
                className="flex-1 h-11 rounded-xl bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pause strokeWidth={2} className="w-4 h-4" />
                <span>Pausa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handlePause();
                  setShowFinishConfirm(true);
                }}
                className="flex-1 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Square strokeWidth={2} className="w-3.5 h-3.5 fill-current" />
                <span>Termina e salva</span>
              </button>
            </>
          )}

          {status === 'paused' && (
            <>
              <button
                type="button"
                onClick={handleStartOrResume}
                className="flex-1 h-11 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Play strokeWidth={2} className="w-4 h-4 fill-current" />
                <span>Riprendi</span>
              </button>
              {canStop && (
                <button
                  type="button"
                  onClick={() => setShowFinishConfirm(true)}
                  className="flex-1 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCircle2 strokeWidth={2} className="w-4 h-4" />
                  <span>Termina e salva</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
