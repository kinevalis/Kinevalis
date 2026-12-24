import type { RunningConfig, RunningLog } from '../types/training';

export interface ParsedRunningImport {
  source: 'gpx' | 'tcx';
  activityName?: string;
  startedAtIso?: string;
  distanceKm: string;
  durationSeconds: number;
  durationText: string;
  paceMinPerKm: string;
  avgSpeedKmh: string;
  elevationGainM: string;
  avgHrBpm: string;
  maxHrBpm: string;
  trackPointsCount: number;
}

/**
 * Parses a decimal string (accepts both comma and dot) into a positive finite number.
 */
export function parsePositiveDecimal(raw?: string | number | null): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  const cleaned = raw.replace(',', '.').trim();
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Parses duration strings in `hh:mm:ss`, `mm:ss`, or raw minutes (e.g. `45` or `45.5`)
 * into total seconds.
 */
export function parseDurationToSeconds(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => p.trim());
    if (parts.length < 2 || parts.length > 3) return null;
    if (parts.some((p) => !/^\d+$/.test(p))) return null;
    const nums = parts.map((p) => Number(p));
    if (nums.length === 2) {
      const [mins, secs] = nums;
      if (secs >= 60) return null;
      const total = mins * 60 + secs;
      return total > 0 ? total : null;
    }
    const [hrs, mins, secs] = nums;
    if (mins >= 60 || secs >= 60) return null;
    const total = hrs * 3600 + mins * 60 + secs;
    return total > 0 ? total : null;
  }

  // Fallback: numeric minutes (e.g. "45" -> 45 min)
  const mins = parsePositiveDecimal(trimmed);
  if (mins === null) return null;
  const total = Math.round(mins * 60);
  return total > 0 ? total : null;
}

/**
 * Formats seconds into `hh:mm:ss` (when >= 1h) or `mm:ss`.
 */
export function formatSecondsToDuration(totalSeconds: number, forceHours = false): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0 || forceHours) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Parses a pace string in `MM:SS` (e.g. `4:55`, `05:10`) or decimal minutes (e.g. `5.25`)
 * into seconds per kilometer.
 */
export function parsePaceToSecondsPerKm(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw
    .trim()
    .replace(/\/km$/i, '')
    .replace(/min\/km$/i, '')
    .trim();
  if (!trimmed) return null;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => p.trim());
    if (parts.length !== 2) return null;
    if (parts.some((p) => !/^\d+$/.test(p))) return null;
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (secs >= 60) return null;
    const total = mins * 60 + secs;
    return total > 0 ? total : null;
  }

  const decimalMins = parsePositiveDecimal(trimmed);
  if (decimalMins === null) return null;
  const total = Math.round(decimalMins * 60);
  return total > 0 ? total : null;
}

/**
 * Formats seconds per kilometer into `M:SS` / `MM:SS` (e.g. `5:05`).
 */
export function formatSecondsPerKmToPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '';
  const rounded = Math.round(secondsPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Computes average pace (`M:SS`) and average speed (`km/h`) from distance (km) and duration (seconds).
 */
export function computePaceAndSpeed(
  distanceKm: number,
  durationSeconds: number
): { paceMinPerKm: string; avgSpeedKmh: string } | null {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0 ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    return null;
  }
  const secPerKm = durationSeconds / distanceKm;
  const speedKmh = distanceKm / (durationSeconds / 3600);
  return {
    paceMinPerKm: formatSecondsPerKmToPace(secPerKm),
    avgSpeedKmh: speedKmh.toFixed(1),
  };
}

/**
 * Computes estimated duration (`hh:mm:ss` or `mm:ss`) and average speed (`km/h`)
 * from distance (km) and pace (seconds/km).
 */
export function computeDurationAndSpeedFromPace(
  distanceKm: number,
  paceSecondsPerKm: number
): { durationSeconds: number; durationText: string; avgSpeedKmh: string } | null {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0 ||
    !Number.isFinite(paceSecondsPerKm) ||
    paceSecondsPerKm <= 0
  ) {
    return null;
  }
  const durationSeconds = Math.round(distanceKm * paceSecondsPerKm);
  const speedKmh = 3600 / paceSecondsPerKm;
  return {
    durationSeconds,
    durationText: formatSecondsToDuration(durationSeconds),
    avgSpeedKmh: speedKmh.toFixed(1),
  };
}

/**
 * Computes average pace (`M:SS`) and duration from distance (km) and average speed (`km/h`).
 */
export function computePaceAndDurationFromSpeed(
  distanceKm: number | null,
  speedKmh: number
): { paceMinPerKm: string; durationSeconds?: number; durationText?: string } | null {
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) return null;
  const secPerKm = 3600 / speedKmh;
  const paceMinPerKm = formatSecondsPerKmToPace(secPerKm);
  if (distanceKm !== null && Number.isFinite(distanceKm) && distanceKm > 0) {
    const durationSeconds = Math.round((distanceKm / speedKmh) * 3600);
    return {
      paceMinPerKm,
      durationSeconds,
      durationText: formatSecondsToDuration(durationSeconds),
    };
  }
  return { paceMinPerKm };
}

/**
 * Calculates great-circle distance in meters between two WGS-84 coordinates (Haversine formula).
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Helper to extract text of the first descendant element matching any localName (namespace-agnostic).
 */
function findFirstTextByLocalNames(root: Element | Document, names: string[]): string | null {
  const lowerNames = new Set(names.map((n) => n.toLowerCase()));
  const all = root.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    const local = (el.localName || el.nodeName.split(':').pop() || '').toLowerCase();
    if (lowerNames.has(local)) {
      const txt = el.textContent?.trim();
      if (txt) return txt;
    }
  }
  return null;
}

/**
 * Extracts a numeric Heart Rate value from a trackpoint/node supporting Garmin, Huawei,
 * Polar, and standard GPX/TCX extensions (`gpxtpx:hr`, `ns3:hr`, `HeartRateBpm > Value`, `hr`, etc.).
 */
function extractHeartRateFromNode(node: Element): number | null {
  const all = node.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    const local = (el.localName || el.nodeName.split(':').pop() || '').toLowerCase();
    if (local === 'heartratebpm') {
      const valText = findFirstTextByLocalNames(el, ['value']) ?? el.textContent?.trim() ?? null;
      const n = valText ? Number(valText) : NaN;
      if (Number.isFinite(n) && n >= 30 && n <= 240) return Math.round(n);
    }
    if (local === 'hr' || local === 'heartrate') {
      const n = Number(el.textContent?.trim() ?? '');
      if (Number.isFinite(n) && n >= 30 && n <= 240) return Math.round(n);
    }
  }
  return null;
}

/**
 * Parses a `.GPX` or `.TCX` XML string entirely client-side using DOMParser.
 * Extracts distance, duration, pace, speed, positive elevation gain (D+), avg HR, and max HR.
 */
export function parseRunningXmlFile(xmlText: string, fileName = ''): ParsedRunningImport {
  if (!xmlText || !xmlText.trim()) {
    throw new Error('Il file selezionato è vuoto.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('File XML non valido o danneggiato. Usa un file .GPX o .TCX standard.');
  }

  const rootLocal = (
    doc.documentElement?.localName ||
    doc.documentElement?.nodeName.split(':').pop() ||
    ''
  ).toLowerCase();

  const lowerName = fileName.toLowerCase();
  const isTcx =
    rootLocal === 'trainingcenterdatabase' ||
    rootLocal === 'activities' ||
    lowerName.endsWith('.tcx');
  const isGpx = rootLocal === 'gpx' || lowerName.endsWith('.gpx');

  if (!isTcx && !isGpx) {
    throw new Error('Formato non riconosciuto. Seleziona un file .GPX o .TCX valido.');
  }

  const allElements = doc.getElementsByTagName('*');
  const findElementsByLocalName = (target: string): Element[] => {
    const targetLower = target.toLowerCase();
    const out: Element[] = [];
    for (let i = 0; i < allElements.length; i++) {
      const el = allElements[i];
      const local = (el.localName || el.nodeName.split(':').pop() || '').toLowerCase();
      if (local === targetLower) out.push(el);
    }
    return out;
  };

  if (isTcx) {
    const laps = findElementsByLocalName('lap');
    const trackpoints = findElementsByLocalName('trackpoint');

    let lapDistanceMeters = 0;
    let lapDurationSeconds = 0;
    let lapAvgHrWeightedSum = 0;
    let lapAvgHrWeight = 0;
    let lapMaxHr = 0;

    for (const lap of laps) {
      const distStr = findFirstTextByLocalNames(lap, ['distancemeters']);
      const timeStr = findFirstTextByLocalNames(lap, ['totaltimeseconds']);
      const distVal = distStr ? Number(distStr) : 0;
      const timeVal = timeStr ? Number(timeStr) : 0;
      if (Number.isFinite(distVal) && distVal > 0) lapDistanceMeters += distVal;
      if (Number.isFinite(timeVal) && timeVal > 0) lapDurationSeconds += timeVal;

      const avgHrNodes = Array.from(lap.getElementsByTagName('*')).filter(
        (e) => (e.localName || e.nodeName.split(':').pop() || '').toLowerCase() === 'averageheartratebpm'
      );
      if (avgHrNodes.length > 0) {
        const val = Number(findFirstTextByLocalNames(avgHrNodes[0], ['value']) ?? '');
        if (Number.isFinite(val) && val >= 30 && val <= 240) {
          const weight = timeVal > 0 ? timeVal : 1;
          lapAvgHrWeightedSum += val * weight;
          lapAvgHrWeight += weight;
        }
      }

      const maxHrNodes = Array.from(lap.getElementsByTagName('*')).filter(
        (e) => (e.localName || e.nodeName.split(':').pop() || '').toLowerCase() === 'maximumheartratebpm'
      );
      if (maxHrNodes.length > 0) {
        const val = Number(findFirstTextByLocalNames(maxHrNodes[0], ['value']) ?? '');
        if (Number.isFinite(val) && val >= 30 && val <= 240 && val > lapMaxHr) {
          lapMaxHr = Math.round(val);
        }
      }
    }

    let tpDistanceMeters = 0;
    let lastMaxTpDistanceMeters = 0;
    let prevLat: number | null = null;
    let prevLon: number | null = null;
    let firstTimeMs: number | null = null;
    let lastTimeMs: number | null = null;
    let prevAlt: number | null = null;
    let elevationGainM = 0;
    let hrSum = 0;
    let hrCount = 0;
    let tpMaxHr = 0;

    for (const tp of trackpoints) {
      const timeText = findFirstTextByLocalNames(tp, ['time']);
      if (timeText) {
        const ms = Date.parse(timeText);
        if (Number.isFinite(ms)) {
          if (firstTimeMs === null || ms < firstTimeMs) firstTimeMs = ms;
          if (lastTimeMs === null || ms > lastTimeMs) lastTimeMs = ms;
        }
      }

      const cumDistText = findFirstTextByLocalNames(tp, ['distancemeters']);
      if (cumDistText) {
        const d = Number(cumDistText);
        if (Number.isFinite(d) && d > lastMaxTpDistanceMeters) {
          lastMaxTpDistanceMeters = d;
        }
      }

      const latText = findFirstTextByLocalNames(tp, ['latitudedegrees']);
      const lonText = findFirstTextByLocalNames(tp, ['longitudedegrees']);
      if (latText && lonText) {
        const lat = Number(latText);
        const lon = Number(lonText);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          if (prevLat !== null && prevLon !== null) {
            const seg = haversineDistanceMeters(prevLat, prevLon, lat, lon);
            if (seg >= 1 && seg < 250) {
              tpDistanceMeters += seg;
            }
          }
          prevLat = lat;
          prevLon = lon;
        }
      }

      const altText = findFirstTextByLocalNames(tp, ['altitudemeters']);
      if (altText) {
        const alt = Number(altText);
        if (Number.isFinite(alt)) {
          if (prevAlt !== null) {
            const diff = alt - prevAlt;
            // Mild 1.5m hysteresis avoids barometric/GPS altitude jitter
            if (diff >= 1.5 && diff < 80) {
              elevationGainM += diff;
              prevAlt = alt;
            } else if (diff <= -1.5) {
              prevAlt = alt;
            }
          } else {
            prevAlt = alt;
          }
        }
      }

      const hr = extractHeartRateFromNode(tp);
      if (hr !== null) {
        hrSum += hr;
        hrCount += 1;
        if (hr > tpMaxHr) tpMaxHr = hr;
      }
    }

    const totalDistanceMeters =
      lapDistanceMeters > 0
        ? lapDistanceMeters
        : lastMaxTpDistanceMeters > 0
        ? lastMaxTpDistanceMeters
        : tpDistanceMeters;

    const totalDurationSeconds =
      lapDurationSeconds > 0
        ? Math.round(lapDurationSeconds)
        : firstTimeMs !== null && lastTimeMs !== null && lastTimeMs > firstTimeMs
        ? Math.round((lastTimeMs - firstTimeMs) / 1000)
        : 0;

    if (totalDistanceMeters <= 0 && totalDurationSeconds <= 0) {
      throw new Error('Nessun dato valido di distanza o durata trovato nel file .TCX.');
    }

    const distanceKmNum = totalDistanceMeters / 1000;
    const computed =
      distanceKmNum > 0 && totalDurationSeconds > 0
        ? computePaceAndSpeed(distanceKmNum, totalDurationSeconds)
        : null;

    const avgHr =
      hrCount > 0
        ? Math.round(hrSum / hrCount)
        : lapAvgHrWeight > 0
        ? Math.round(lapAvgHrWeightedSum / lapAvgHrWeight)
        : null;
    const maxHr = tpMaxHr > 0 ? tpMaxHr : lapMaxHr > 0 ? lapMaxHr : null;
    const activityName =
      findFirstTextByLocalNames(doc, ['notes', 'name']) ||
      fileName.replace(/\.tcx$/i, '').trim() ||
      undefined;

    return {
      source: 'tcx',
      activityName,
      startedAtIso: firstTimeMs !== null ? new Date(firstTimeMs).toISOString() : undefined,
      distanceKm: distanceKmNum > 0 ? distanceKmNum.toFixed(2) : '',
      durationSeconds: totalDurationSeconds,
      durationText: totalDurationSeconds > 0 ? formatSecondsToDuration(totalDurationSeconds) : '',
      paceMinPerKm: computed?.paceMinPerKm ?? '',
      avgSpeedKmh: computed?.avgSpeedKmh ?? '',
      elevationGainM: elevationGainM >= 1 ? String(Math.round(elevationGainM)) : '',
      avgHrBpm: avgHr ? String(avgHr) : '',
      maxHrBpm: maxHr ? String(maxHr) : '',
      trackPointsCount: trackpoints.length,
    };
  }

  // GPX parsing
  const trkpts = findElementsByLocalName('trkpt');
  if (trkpts.length === 0) {
    throw new Error('Nessun punto GPS (<trkpt>) trovato nel file .GPX.');
  }

  let totalDistanceMeters = 0;
  let prevLat: number | null = null;
  let prevLon: number | null = null;
  let firstTimeMs: number | null = null;
  let lastTimeMs: number | null = null;
  let prevEle: number | null = null;
  let elevationGainM = 0;
  let hrSum = 0;
  let hrCount = 0;
  let maxHr = 0;

  for (const pt of trkpts) {
    const lat = Number(pt.getAttribute('lat'));
    const lon = Number(pt.getAttribute('lon'));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      if (prevLat !== null && prevLon !== null) {
        const seg = haversineDistanceMeters(prevLat, prevLon, lat, lon);
        if (seg >= 1 && seg < 250) {
          totalDistanceMeters += seg;
        }
      }
      prevLat = lat;
      prevLon = lon;
    }

    const timeText = findFirstTextByLocalNames(pt, ['time']);
    if (timeText) {
      const ms = Date.parse(timeText);
      if (Number.isFinite(ms)) {
        if (firstTimeMs === null || ms < firstTimeMs) firstTimeMs = ms;
        if (lastTimeMs === null || ms > lastTimeMs) lastTimeMs = ms;
      }
    }

    const eleText = findFirstTextByLocalNames(pt, ['ele']);
    if (eleText) {
      const ele = Number(eleText);
      if (Number.isFinite(ele)) {
        if (prevEle !== null) {
          const diff = ele - prevEle;
          if (diff >= 1.5 && diff < 80) {
            elevationGainM += diff;
            prevEle = ele;
          } else if (diff <= -1.5) {
            prevEle = ele;
          }
        } else {
          prevEle = ele;
        }
      }
    }

    const hr = extractHeartRateFromNode(pt);
    if (hr !== null) {
      hrSum += hr;
      hrCount += 1;
      if (hr > maxHr) maxHr = hr;
    }
  }

  const totalDurationSeconds =
    firstTimeMs !== null && lastTimeMs !== null && lastTimeMs > firstTimeMs
      ? Math.round((lastTimeMs - firstTimeMs) / 1000)
      : 0;
  const distanceKmNum = totalDistanceMeters / 1000;
  const computed =
    distanceKmNum > 0 && totalDurationSeconds > 0
      ? computePaceAndSpeed(distanceKmNum, totalDurationSeconds)
      : null;

  const activityName =
    findFirstTextByLocalNames(doc, ['name']) ||
    fileName.replace(/\.gpx$/i, '').trim() ||
    undefined;

  return {
    source: 'gpx',
    activityName,
    startedAtIso: firstTimeMs !== null ? new Date(firstTimeMs).toISOString() : undefined,
    distanceKm: distanceKmNum > 0 ? distanceKmNum.toFixed(2) : '',
    durationSeconds: totalDurationSeconds,
    durationText: totalDurationSeconds > 0 ? formatSecondsToDuration(totalDurationSeconds) : '',
    paceMinPerKm: computed?.paceMinPerKm ?? '',
    avgSpeedKmh: computed?.avgSpeedKmh ?? '',
    elevationGainM: elevationGainM >= 1 ? String(Math.round(elevationGainM)) : '',
    avgHrBpm: hrCount > 0 ? String(Math.round(hrSum / hrCount)) : '',
    maxHrBpm: maxHr > 0 ? String(maxHr) : '',
    trackPointsCount: trkpts.length,
  };
}

/**
 * Extracts normalized structured metrics from either RunningConfig or RunningLog
 * (providing graceful backward compatibility with legacy distanceValue/durationMinutes/pace fields).
 */
export function normalizeRunningFields(
  data?: Partial<RunningConfig & RunningLog> | null
): {
  distanceKm: string;
  durationText: string;
  paceMinPerKm: string;
  avgSpeedKmh: string;
  avgHrBpm: string;
  maxHrBpm: string;
  elevationGainM: string;
  rpe: string;
} {
  if (!data) {
    return {
      distanceKm: '',
      durationText: '',
      paceMinPerKm: '',
      avgSpeedKmh: '',
      avgHrBpm: '',
      maxHrBpm: '',
      elevationGainM: '',
      rpe: '',
    };
  }

  let distanceKm = data.distanceKm?.trim() ?? '';
  if (!distanceKm && data.distanceValue?.trim()) {
    const val = parsePositiveDecimal(data.distanceValue);
    if (val !== null) {
      distanceKm =
        data.distanceUnit === 'm' ? (val / 1000).toFixed(2) : String(val);
    }
  }

  let durationText = data.durationText?.trim() ?? '';
  if (!durationText && typeof data.durationSeconds === 'number' && data.durationSeconds > 0) {
    durationText = formatSecondsToDuration(data.durationSeconds);
  } else if (!durationText && data.durationMinutes?.trim()) {
    const secs = parseDurationToSeconds(data.durationMinutes);
    durationText = secs ? formatSecondsToDuration(secs) : data.durationMinutes.trim();
  }

  let paceMinPerKm = data.paceMinPerKm?.trim() || data.pace?.trim() || '';
  let avgSpeedKmh = data.avgSpeedKmh?.trim() ?? '';

  const distNum = parsePositiveDecimal(distanceKm);
  const durSecs = parseDurationToSeconds(durationText);
  const paceSecs = parsePaceToSecondsPerKm(paceMinPerKm);

  if (distNum && durSecs && (!paceMinPerKm || !avgSpeedKmh)) {
    const calc = computePaceAndSpeed(distNum, durSecs);
    if (calc) {
      if (!paceMinPerKm) paceMinPerKm = calc.paceMinPerKm;
      if (!avgSpeedKmh) avgSpeedKmh = calc.avgSpeedKmh;
    }
  } else if (distNum && paceSecs && (!durationText || !avgSpeedKmh)) {
    const calc = computeDurationAndSpeedFromPace(distNum, paceSecs);
    if (calc) {
      if (!durationText) durationText = calc.durationText;
      if (!avgSpeedKmh) avgSpeedKmh = calc.avgSpeedKmh;
    }
  }

  return {
    distanceKm,
    durationText,
    paceMinPerKm,
    avgSpeedKmh,
    avgHrBpm: data.avgHrBpm?.trim() ?? '',
    maxHrBpm: data.maxHrBpm?.trim() ?? '',
    elevationGainM: data.elevationGainM?.trim() ?? '',
    rpe: data.rpe?.trim() || data.hrZoneOrRpe?.trim() || '',
  };
}

export interface RunningMetricChip {
  label: string;
  value: string;
}

export function buildRunningMetricChips(
  data?: Partial<RunningConfig & RunningLog> | null
): RunningMetricChip[] {
  const n = normalizeRunningFields(data);
  const chips: RunningMetricChip[] = [];
  if (n.distanceKm) chips.push({ label: 'Distanza', value: `${n.distanceKm} km` });
  if (n.durationText) chips.push({ label: 'Durata', value: n.durationText });
  if (n.paceMinPerKm) chips.push({ label: 'Passo', value: `${n.paceMinPerKm} /km` });
  if (n.avgSpeedKmh) chips.push({ label: 'Velocità', value: `${n.avgSpeedKmh} km/h` });
  if (n.elevationGainM) chips.push({ label: 'Dislivello', value: `${n.elevationGainM} m D+` });
  if (n.avgHrBpm) chips.push({ label: 'FC media', value: `${n.avgHrBpm} bpm` });
  if (n.maxHrBpm) chips.push({ label: 'FC max', value: `${n.maxHrBpm} bpm` });
  if (n.rpe) chips.push({ label: 'RPE', value: n.rpe });
  return chips;
}

export function hasAnyRunningMetrics(
  data?: Partial<RunningConfig & RunningLog> | null
): boolean {
  return buildRunningMetricChips(data).length > 0;
}

export function getRunningSourceLabel(source?: RunningLog['source']): string | null {
  switch (source) {
    case 'gps_live':
      return 'Corsa Live GPS';
    case 'gpx':
      return 'Importato .GPX';
    case 'tcx':
      return 'Importato .TCX';
    default:
      return null;
  }
}
