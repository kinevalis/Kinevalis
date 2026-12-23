import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import type {
  ScheduledWorkout,
  TrainingCategory,
  WorkoutSessionRecord,
} from '../../types/training';
import { getTodayIsoDate } from '../../utils/calculations';
import {
  TRAINING_CATEGORIES,
  getSessionCategories,
  getTrainingCategoryMeta,
  normalizeTrainingCategory,
} from '../../utils/training';

interface WorkoutCalendarCardProps {
  sessions: WorkoutSessionRecord[];
  scheduledWorkouts: ScheduledWorkout[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string | null) => void;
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

const WEEKDAYS_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

const CATEGORY_ORDER: TrainingCategory[] = ['forza', 'potenza', 'circuit', 'corsa'];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

interface DayCalendarInfo {
  completedCount: number;
  completedCategories: TrainingCategory[];
  plannedCategories: TrainingCategory[];
  plannedCount: number;
}

export function WorkoutCalendarCard({
  sessions,
  scheduledWorkouts,
  selectedDate,
  onSelectDate,
}: WorkoutCalendarCardProps) {
  const todayIso = getTodayIsoDate();
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = todayIso.split('-').map(Number);
    return [y, m - 1];
  }, [todayIso]);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth);

  const dayMetaByDate = useMemo(() => {
    const map = new Map<string, DayCalendarInfo>();

    const ensureEntry = (dateIso: string): DayCalendarInfo => {
      let existing = map.get(dateIso);
      if (!existing) {
        existing = {
          completedCount: 0,
          completedCategories: [],
          plannedCategories: [],
          plannedCount: 0,
        };
        map.set(dateIso, existing);
      }
      return existing;
    };

    const completedCatSets = new Map<string, Set<TrainingCategory>>();

    for (const sess of sessions) {
      const entry = ensureEntry(sess.date);
      entry.completedCount += 1;
      let catSet = completedCatSets.get(sess.date);
      if (!catSet) {
        catSet = new Set<TrainingCategory>();
        completedCatSets.set(sess.date, catSet);
      }
      for (const cat of getSessionCategories(sess)) {
        catSet.add(cat);
      }
    }

    for (const sw of scheduledWorkouts) {
      const entry = ensureEntry(sw.date);
      const cat = normalizeTrainingCategory(sw.category);
      if (sw.completed) {
        if (!sw.sessionId) {
          entry.completedCount += 1;
        }
        let catSet = completedCatSets.get(sw.date);
        if (!catSet) {
          catSet = new Set<TrainingCategory>();
          completedCatSets.set(sw.date, catSet);
        }
        catSet.add(cat);
      } else {
        entry.plannedCount += 1;
        entry.plannedCategories.push(cat);
      }
    }

    for (const [dateIso, entry] of map.entries()) {
      const catSet = completedCatSets.get(dateIso);
      if (catSet) {
        entry.completedCategories = CATEGORY_ORDER.filter((c) => catSet.has(c));
      }
    }

    return map;
  }, [sessions, scheduledWorkouts]);

  const monthStats = useMemo(() => {
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let completed = 0;
    let planned = 0;
    for (const sess of sessions) {
      if (sess.date.startsWith(monthPrefix)) completed += 1;
    }
    for (const sw of scheduledWorkouts) {
      if (!sw.date.startsWith(monthPrefix)) continue;
      if (sw.completed) {
        if (!sw.sessionId) completed += 1;
      } else {
        planned += 1;
      }
    }
    return { completed, planned };
  }, [sessions, scheduledWorkouts, viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay();
    const leadingBlanks = (firstDayJs + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ key: string; day: number | null; iso: string | null }> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ key: `blank-${i}`, day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(viewYear, viewMonth, d);
      cells.push({ key: iso, day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const isViewingCurrentMonth = viewYear === todayYear && viewMonth === todayMonth;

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

  const handleJumpToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth);
  };

  return (
    <section
      aria-label="Calendario mensile allenamenti"
      className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-3.5 sm:p-4 space-y-3"
    >
      {/* Header: Month Navigation + Monthly Counters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Mese precedente"
            className="h-8 w-8 rounded-[8px] border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Mese successivo"
            className="h-8 w-8 rounded-[8px] border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <h2 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] ml-1">
            {MONTH_NAMES_IT[viewMonth]}{' '}
            <span className="tabular-nums font-normal text-slate-600 dark:text-[#8E8E93]">
              {viewYear}
            </span>
          </h2>

          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="h-7 px-2 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-[11px] font-medium text-slate-800 dark:text-[#FFFFFF] cursor-pointer shrink-0"
            >
              Oggi
            </button>
          )}
        </div>

        {/* Monthly Stats */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
          <span>
            <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
              {monthStats.completed}
            </strong>{' '}
            {monthStats.completed === 1 ? 'completata' : 'completate'}
          </span>
          <span className="text-slate-300 dark:text-[#3A3A3C]" aria-hidden="true">
            ·
          </span>
          <span>
            <strong className="font-semibold text-slate-800 dark:text-[#FFFFFF]">
              {monthStats.planned}
            </strong>{' '}
            {monthStats.planned === 1 ? 'programmata' : 'programmate'}
          </span>
        </div>
      </div>

      {/* Weekday Headers (Monday-first) */}
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS_IT.map((dayName) => (
          <div
            key={dayName}
            className="text-center text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] py-0.5"
          >
            {dayName}
          </div>
        ))}
      </div>

      {/* Days Grid — Every day is clickable to inspect or schedule */}
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          if (cell.day === null || cell.iso === null) {
            return <div key={cell.key} className="h-11 sm:h-12" aria-hidden="true" />;
          }

          const dayInfo = dayMetaByDate.get(cell.iso);
          const completedCats = dayInfo?.completedCategories ?? [];
          const plannedCats = dayInfo?.plannedCategories ?? [];
          const hasCompleted = completedCats.length > 0;
          const hasPlanned = plannedCats.length > 0;
          const primaryCompletedMeta = hasCompleted
            ? getTrainingCategoryMeta(completedCats[0])
            : null;
          const isToday = cell.iso === todayIso;
          const isSelected = selectedDate === cell.iso;

          let cellClasses =
            'h-11 sm:h-12 w-full rounded-[10px] flex flex-col items-center justify-center gap-1 text-[13px] tabular-nums transition-all relative select-none border cursor-pointer ';

          if (hasCompleted && primaryCompletedMeta) {
            // Completed day -> full colored cell in category color
            cellClasses += `${primaryCompletedMeta.calendarCompletedClass} font-semibold shadow-xs hover:opacity-95 `;
            if (isSelected) {
              cellClasses +=
                'ring-2 ring-offset-1 ring-slate-800 dark:ring-white ring-offset-white dark:ring-offset-[#111113] ';
            } else if (isToday) {
              cellClasses += 'ring-1 ring-slate-800 dark:ring-white/70 ';
            }
          } else if (hasPlanned) {
            // Scheduled-only day -> neutral background + colored dot(s) below the day number
            cellClasses += 'font-semibold text-slate-800 dark:text-white ';
            if (isSelected) {
              cellClasses +=
                'bg-slate-100/90 dark:bg-[#1C1C1E] border-slate-800 dark:border-white ';
            } else if (isToday) {
              cellClasses +=
                'bg-slate-100/75 dark:bg-[#18181B] border-slate-400 dark:border-[#8E8E93] hover:bg-slate-200/80 dark:hover:bg-[#222226] ';
            } else {
              cellClasses +=
                'bg-transparent border-slate-200/90 dark:border-[#222225] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] ';
            }
          } else {
            // Empty day -> clickable to schedule
            if (isSelected) {
              cellClasses +=
                'bg-slate-100/90 dark:bg-[#1C1C1E] border-slate-800 dark:border-white text-slate-800 dark:text-white font-semibold ';
            } else if (isToday) {
              cellClasses +=
                'border-slate-400 dark:border-[#8E8E93] text-slate-800 dark:text-white font-semibold hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] ';
            } else {
              cellClasses +=
                'border-transparent text-slate-600 dark:text-[#8E8E93] font-normal hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] hover:text-slate-900 dark:hover:text-white ';
            }
          }

          const ariaParts: string[] = [`${cell.day} ${MONTH_NAMES_IT[viewMonth]} ${viewYear}`];
          if (hasCompleted) {
            ariaParts.push(
              `${dayInfo!.completedCount} ${
                dayInfo!.completedCount === 1 ? 'seduta completata' : 'sedute completate'
              }`
            );
          }
          if (hasPlanned) {
            ariaParts.push(
              `${dayInfo!.plannedCount} ${
                dayInfo!.plannedCount === 1 ? 'seduta programmata' : 'sedute programmate'
              }`
            );
          }
          if (isToday) ariaParts.push('Oggi');

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : cell.iso)}
              aria-pressed={isSelected}
              aria-label={ariaParts.join(' — ')}
              className={cellClasses}
            >
              <span className="leading-none">{cell.day}</span>

              {/* Bottom indicator row: colored dot(s) for scheduled workouts or secondary completed categories */}
              {hasCompleted ? (
                <span
                  className="flex items-center justify-center gap-0.5 h-2"
                  aria-hidden="true"
                >
                  {completedCats.length > 1 &&
                    completedCats.slice(1, 4).map((catId) => {
                      const cMeta = getTrainingCategoryMeta(catId);
                      return (
                        <span
                          key={`c-${catId}`}
                          className={`w-1.5 h-1.5 rounded-full ring-1 ring-white/90 shrink-0 ${cMeta.dotClass}`}
                        />
                      );
                    })}
                  {plannedCats.slice(0, 3).map((catId, idx) => {
                    const pMeta = getTrainingCategoryMeta(catId);
                    return (
                      <span
                        key={`p-${catId}-${idx}`}
                        className={`w-1.5 h-1.5 rounded-full ring-1 ring-white/90 shrink-0 ${pMeta.dotClass}`}
                      />
                    );
                  })}
                </span>
              ) : hasPlanned ? (
                <span
                  className="flex items-center justify-center gap-1 h-2"
                  aria-hidden="true"
                >
                  {plannedCats.slice(0, 4).map((catId, idx) => {
                    const pMeta = getTrainingCategoryMeta(catId);
                    return (
                      <span
                        key={`${catId}-${idx}`}
                        className={`w-2 h-2 rounded-full shrink-0 ${pMeta.dotClass}`}
                      />
                    );
                  })}
                </span>
              ) : (
                <span className="h-2" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend: 4 Category Colors + Scheduled (Dot) vs Completed (Colored Day) */}
      <div className="pt-2.5 border-t border-slate-200/90 dark:border-[#222225] space-y-2 text-[11px] text-slate-600 dark:text-[#8E8E93]">
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
          aria-label="Legenda colori categorie allenamento"
        >
          {TRAINING_CATEGORIES.map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`}
                aria-hidden="true"
              />
              <span>{cat.label}</span>
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-[#222225]/60">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full bg-orange-600 dark:bg-orange-500 shrink-0"
                aria-hidden="true"
              />
              <span>Pallino = Programmata</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3.5 h-3.5 rounded-[4px] bg-orange-600 dark:bg-orange-500 shrink-0"
                aria-hidden="true"
              />
              <span>Giorno colorato = Completata</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-[4px] border border-slate-500 dark:border-[#8E8E93] shrink-0"
                aria-hidden="true"
              />
              <span>Oggi</span>
            </span>
          </div>

          {selectedDate && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-orange-800 dark:text-[#F97316] hover:opacity-80 transition-opacity cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
              <span>Chiudi giorno</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
