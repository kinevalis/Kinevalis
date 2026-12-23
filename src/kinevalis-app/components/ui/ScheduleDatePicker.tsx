import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type {
  ScheduledWorkout,
  TrainingCategory,
  WorkoutSessionRecord,
} from '../../types/training';
import { formatItalianDate, getTodayIsoDate } from '../../utils/calculations';
import {
  TRAINING_CATEGORIES,
  getSessionCategories,
  getTrainingCategoryMeta,
  normalizeTrainingCategory,
} from '../../utils/training';

interface ScheduleDatePickerProps {
  selectedDates: string[];
  accentHex?: string;
  currentRoutineId?: string | null;
  scheduledWorkouts?: ScheduledWorkout[];
  sessions?: WorkoutSessionRecord[];
  onToggleDate: (isoDate: string) => void;
  title?: string;
}

const MONTH_NAMES_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

const SHORT_MONTHS_IT = [
  'gen',
  'feb',
  'mar',
  'apr',
  'mag',
  'giu',
  'lug',
  'ago',
  'set',
  'ott',
  'nov',
  'dic',
];

const WEEKDAYS_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const CATEGORY_ORDER: TrainingCategory[] = ['forza', 'potenza', 'circuit', 'corsa'];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

function formatDayShortMonth(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || !SHORT_MONTHS_IT[monthIdx]) {
    return iso;
  }
  return `${day} ${SHORT_MONTHS_IT[monthIdx]}`;
}

interface ExistingDayInfo {
  completedCategories: TrainingCategory[];
  otherPlannedCategories: TrainingCategory[];
}

interface MonthPlanEntry {
  key: string;
  date: string;
  title: string;
  category: TrainingCategory;
  completed: boolean;
}

export function ScheduleDatePicker({
  selectedDates,
  accentHex = '#F97316',
  currentRoutineId = null,
  scheduledWorkouts = [],
  sessions = [],
  onToggleDate,
  title = 'Seleziona una o più date',
}: ScheduleDatePickerProps) {
  const todayIso = getTodayIsoDate();
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = todayIso.split('-').map(Number);
    return [y, m - 1];
  }, [todayIso]);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth);
  const [lastTouchedDate, setLastTouchedDate] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates]);
  const sortedDates = useMemo(() => [...selectedDates].sort(), [selectedDates]);

  // Index existing completed sessions and other scheduled workouts by YYYY-MM-DD
  const existingByDate = useMemo(() => {
    const map = new Map<string, ExistingDayInfo>();
    const completedSets = new Map<string, Set<TrainingCategory>>();

    const ensure = (iso: string): ExistingDayInfo => {
      let info = map.get(iso);
      if (!info) {
        info = { completedCategories: [], otherPlannedCategories: [] };
        map.set(iso, info);
      }
      return info;
    };

    for (const sess of sessions) {
      ensure(sess.date);
      let cSet = completedSets.get(sess.date);
      if (!cSet) {
        cSet = new Set<TrainingCategory>();
        completedSets.set(sess.date, cSet);
      }
      for (const cat of getSessionCategories(sess)) {
        cSet.add(cat);
      }
    }

    for (const sw of scheduledWorkouts) {
      const cat = normalizeTrainingCategory(sw.category);
      if (sw.completed) {
        ensure(sw.date);
        let cSet = completedSets.get(sw.date);
        if (!cSet) {
          cSet = new Set<TrainingCategory>();
          completedSets.set(sw.date, cSet);
        }
        cSet.add(cat);
      } else {
        // Exclude uncompleted entries belonging to the routine currently being edited
        // (those are represented live by `selectedDates` so toggling them updates immediately)
        if (currentRoutineId && sw.workoutId === currentRoutineId) continue;
        const info = ensure(sw.date);
        info.otherPlannedCategories.push(cat);
      }
    }

    for (const [iso, info] of map.entries()) {
      const cSet = completedSets.get(iso);
      if (cSet) {
        info.completedCategories = CATEGORY_ORDER.filter((c) => cSet.has(c));
      }
    }

    return map;
  }, [sessions, scheduledWorkouts, currentRoutineId]);

  // Build concise list of existing workouts in the visible month (and any touched/selected date)
  const visiblePlanEntries = useMemo<MonthPlanEntry[]>(() => {
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const entries: MonthPlanEntry[] = [];
    const seenSessionIds = new Set<string>();

    for (const sess of sessions) {
      const inScope =
        sess.date.startsWith(monthPrefix) ||
        sess.date === lastTouchedDate ||
        selectedSet.has(sess.date);
      if (!inScope) continue;
      seenSessionIds.add(sess.id);
      const cats = getSessionCategories(sess);
      entries.push({
        key: `sess-${sess.id}`,
        date: sess.date,
        title: sess.name,
        category: cats[0] ?? 'forza',
        completed: true,
      });
    }

    for (const sw of scheduledWorkouts) {
      const inScope =
        sw.date.startsWith(monthPrefix) ||
        sw.date === lastTouchedDate ||
        selectedSet.has(sw.date);
      if (!inScope) continue;
      if (sw.completed) {
        if (sw.sessionId && seenSessionIds.has(sw.sessionId)) continue;
        entries.push({
          key: `sw-${sw.id}`,
          date: sw.date,
          title: sw.workoutTitle,
          category: normalizeTrainingCategory(sw.category),
          completed: true,
        });
      } else {
        if (currentRoutineId && sw.workoutId === currentRoutineId) continue;
        entries.push({
          key: `sw-${sw.id}`,
          date: sw.date,
          title: sw.workoutTitle,
          category: normalizeTrainingCategory(sw.category),
          completed: false,
        });
      }
    }

    return entries.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.completed !== b.completed) return a.completed ? -1 : 1;
      return a.title.localeCompare(b.title, 'it');
    });
  }, [sessions, scheduledWorkouts, currentRoutineId, viewYear, viewMonth, lastTouchedDate, selectedSet]);

  const quickDates = useMemo(
    () => [
      { label: 'Oggi', iso: todayIso },
      { label: 'Domani', iso: addDaysIso(todayIso, 1) },
      { label: 'Dopodomani', iso: addDaysIso(todayIso, 2) },
    ],
    [todayIso]
  );

  const cells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay();
    const leadingBlanks = (firstDayJs + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const result: Array<{ key: string; day: number | null; iso: string | null }> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      result.push({ key: `b-${i}`, day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(viewYear, viewMonth, d);
      result.push({ key: iso, day: d, iso });
    }
    return result;
  }, [viewYear, viewMonth]);

  const handleToggleDay = (iso: string) => {
    setLastTouchedDate(iso);
    onToggleDate(iso);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-3 space-y-3">
      {/* Header + Quick shortcuts */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white">
          <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: accentHex }} strokeWidth={1.75} />
          <span>{title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {quickDates.map((q) => {
            const active = selectedSet.has(q.iso);
            return (
              <button
                key={q.iso}
                type="button"
                onClick={() => handleToggleDay(q.iso)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'text-white border-transparent'
                    : 'bg-[#F5F7FA] dark:bg-[#1C1C1E] border-slate-200/90 dark:border-[#2C2C2E] text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-[#262629]'
                }`}
                style={active ? { backgroundColor: accentHex } : undefined}
              >
                {q.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Month navigation */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Mese precedente"
          className="h-7 w-7 rounded-lg border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>

        <span className="text-[13px] font-semibold text-slate-800 dark:text-white">
          {MONTH_NAMES_IT[viewMonth]}{' '}
          <span className="font-normal tabular-nums text-slate-600 dark:text-[#8E8E93]">
            {viewYear}
          </span>
        </span>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Mese successivo"
          className="h-7 w-7 rounded-lg border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Mini calendar grid with existing planned dots + completed colored cells + crisp ring on selected dates */}
      <div className="space-y-1">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS_IT.map((wd) => (
            <div
              key={wd}
              className="text-center text-[10px] font-medium text-slate-600 dark:text-[#8E8E93]"
            >
              {wd}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            if (cell.day === null || cell.iso === null) {
              return <div key={cell.key} className="h-9" aria-hidden="true" />;
            }
            const isSelected = selectedSet.has(cell.iso);
            const isToday = cell.iso === todayIso;
            const dayInfo = existingByDate.get(cell.iso);
            const completedCats = dayInfo?.completedCategories ?? [];
            const otherPlannedCats = dayInfo?.otherPlannedCategories ?? [];
            const hasCompleted = completedCats.length > 0;
            const hasOtherPlanned = otherPlannedCats.length > 0;
            const primaryCompletedMeta = hasCompleted
              ? getTrainingCategoryMeta(completedCats[0])
              : null;

            let cellClasses =
              'h-9 w-full rounded-lg text-[12px] tabular-nums flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer border relative ';

            let inlineStyle: React.CSSProperties | undefined;

            if (hasCompleted && primaryCompletedMeta) {
              // Completed day -> full colored cell matching History Calendar
              cellClasses += `${primaryCompletedMeta.calendarCompletedClass} font-semibold `;
              if (isSelected) {
                cellClasses +=
                  'ring-2 ring-slate-800 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-[#111113] ';
              } else if (isToday) {
                cellClasses += 'ring-1 ring-slate-800 dark:ring-white/60 ';
              }
            } else if (isSelected) {
              // Newly/actively selected day for current routine -> crisp dedicated ring + subtle accent fill
              cellClasses +=
                'font-semibold text-slate-800 dark:text-white ring-2 ring-slate-800 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-[#111113] ';
              inlineStyle = {
                borderColor: accentHex,
                backgroundColor: `${accentHex}24`,
              };
            } else if (hasOtherPlanned) {
              cellClasses += isToday
                ? 'border-slate-400 dark:border-[#8E8E93] bg-slate-100/75 dark:bg-[#18181B] text-slate-800 dark:text-white font-semibold hover:bg-slate-200/80 dark:hover:bg-[#222226] '
                : 'border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-white font-semibold hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] ';
            } else if (isToday) {
              cellClasses +=
                'border-slate-300 dark:border-[#3A3A3C] text-slate-800 dark:text-white font-semibold hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] ';
            } else {
              cellClasses +=
                'border-transparent text-slate-600 dark:text-[#8E8E93] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] hover:text-slate-900 dark:hover:text-white ';
            }

            const dotRingClass = hasCompleted ? 'ring-1 ring-white/90' : '';

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => handleToggleDay(cell.iso!)}
                aria-pressed={isSelected}
                aria-label={`${cell.day} ${MONTH_NAMES_IT[viewMonth]} ${viewYear}`}
                className={cellClasses}
                style={inlineStyle}
              >
                <span className="leading-none">{cell.day}</span>

                {/* Bottom dots row: existing planned workouts + current selected routine + secondary completed */}
                <span className="flex items-center justify-center gap-0.5 h-1.5" aria-hidden="true">
                  {hasCompleted &&
                    completedCats.length > 1 &&
                    completedCats.slice(1, 3).map((catId) => {
                      const cMeta = getTrainingCategoryMeta(catId);
                      return (
                        <span
                          key={`cc-${catId}`}
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${cMeta.dotClass} ${dotRingClass}`}
                        />
                      );
                    })}
                  {otherPlannedCats.slice(0, 3).map((catId, idx) => {
                    const pMeta = getTrainingCategoryMeta(catId);
                    return (
                      <span
                        key={`op-${catId}-${idx}`}
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${pMeta.dotClass} ${dotRingClass}`}
                      />
                    );
                  })}
                  {isSelected && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotRingClass}`}
                      style={{ backgroundColor: accentHex }}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected date chips for current routine */}
      {sortedDates.length > 0 && (
        <div className="pt-2 border-t border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center gap-1.5">
          {sortedDates.map((iso) => (
            <span
              key={iso}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-800 dark:text-white"
              style={{
                borderColor: `${accentHex}66`,
                backgroundColor: `${accentHex}18`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: accentHex }}
                aria-hidden="true"
              />
              <span>{formatItalianDate(iso)}</span>
              <button
                type="button"
                onClick={() => handleToggleDay(iso)}
                aria-label={`Rimuovi data ${formatItalianDate(iso)}`}
                className="ml-0.5 text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] cursor-pointer"
              >
                <X className="w-3 h-3" strokeWidth={2} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Compact Legend matching History Calendar */}
      <div className="pt-2 border-t border-slate-200/90 dark:border-[#222225] space-y-1.5 text-[10.5px] text-slate-600 dark:text-[#8E8E93]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {TRAINING_CATEGORIES.map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.dotClass}`}
                aria-hidden="true"
              />
              <span>{cat.shortLabel}</span>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <span
              className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
              aria-hidden="true"
            />
            <span>Pallino = Programmata</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-[3px] bg-orange-500 shrink-0"
              aria-hidden="true"
            />
            <span>Casella colorata = Completata</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-[3px] ring-2 ring-slate-800 dark:ring-white shrink-0"
              aria-hidden="true"
            />
            <span>Selezionata ora</span>
          </span>
        </div>
      </div>

      {/* Concise overview of other workouts already scheduled or completed in the visible month / touched dates */}
      {visiblePlanEntries.length > 0 && (
        <div className="pt-2 border-t border-slate-200/90 dark:border-[#222225] space-y-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-600 dark:text-[#8E8E93]">
            Già in calendario · {MONTH_NAMES_IT[viewMonth]}
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {visiblePlanEntries.map((entry) => {
              const catMeta = getTrainingCategoryMeta(entry.category);
              const isHighlighted =
                entry.date === lastTouchedDate || selectedSet.has(entry.date);
              return (
                <div
                  key={entry.key}
                  className={`rounded-lg px-2 py-1.5 flex items-center justify-between gap-2 text-[11px] border transition-colors ${
                    isHighlighted
                      ? 'bg-[#F5F7FA] dark:bg-white/[0.06] border-slate-300 dark:border-white/20'
                      : 'bg-slate-100/75 dark:bg-white/[0.02] border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${catMeta.dotClass}`}
                      aria-hidden="true"
                    />
                    <span className="font-semibold tabular-nums text-slate-800 dark:text-white shrink-0">
                      {formatDayShortMonth(entry.date)}
                    </span>
                    <span className="text-slate-500 shrink-0" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-800 dark:text-white truncate">
                      {entry.title}{' '}
                      <span className="text-slate-600 dark:text-[#8E8E93]">
                        ({catMeta.label})
                      </span>
                    </span>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold leading-none shrink-0 ${
                      entry.completed
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-[#A1A1AA]'
                    }`}
                  >
                    {entry.completed ? 'Completata' : 'Programmata'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
