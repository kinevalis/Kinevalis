import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import type { WorkoutSessionRecord } from '../../types/training';
import { getTodayIsoDate } from '../../utils/calculations';

interface WorkoutCalendarCardProps {
  sessions: WorkoutSessionRecord[];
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

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function WorkoutCalendarCard({
  sessions,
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

  const sessionsCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const sess of sessions) {
      map.set(sess.date, (map.get(sess.date) ?? 0) + 1);
    }
    return map;
  }, [sessions]);

  const sessionsInMonthCount = useMemo(() => {
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let count = 0;
    for (const sess of sessions) {
      if (sess.date.startsWith(monthPrefix)) {
        count += 1;
      }
    }
    return count;
  }, [sessions, viewYear, viewMonth]);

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
      className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] p-4 space-y-3"
    >
      {/* Header: Month Navigation + Monthly Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Mese precedente"
            className="h-8 w-8 rounded-[8px] border border-[#E5E5EA] dark:border-[#222225] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Mese successivo"
            className="h-8 w-8 rounded-[8px] border border-[#E5E5EA] dark:border-[#222225] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <h2 className="text-[15px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF] ml-1">
            {MONTH_NAMES_IT[viewMonth]}{' '}
            <span className="tabular-nums font-normal text-[#6E6E73] dark:text-[#8E8E93]">
              {viewYear}
            </span>
          </h2>

          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="h-7 px-2 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[11px] font-medium text-[#111113] dark:text-[#FFFFFF] cursor-pointer"
            >
              Oggi
            </button>
          )}
        </div>

        {/* Top-Right Monthly Sessions Counter */}
        <div className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
          <strong className="font-semibold text-[#111113] dark:text-[#FFFFFF]">
            {sessionsInMonthCount}
          </strong>{' '}
          {sessionsInMonthCount === 1 ? 'sessione' : 'sessioni'} questo mese
        </div>
      </div>

      {/* Weekday Headers (Monday-first) */}
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS_IT.map((dayName) => (
          <div
            key={dayName}
            className="text-center text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] py-0.5"
          >
            {dayName}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          if (cell.day === null || cell.iso === null) {
            return <div key={cell.key} className="h-9 sm:h-10" aria-hidden="true" />;
          }

          const workoutCount = sessionsCountByDate.get(cell.iso) ?? 0;
          const hasWorkout = workoutCount > 0;
          const isToday = cell.iso === todayIso;
          const isSelected = selectedDate === cell.iso;

          let cellClasses =
            'h-9 sm:h-10 w-full rounded-[10px] flex flex-col items-center justify-center gap-0.5 text-[13px] tabular-nums transition-colors relative select-none ';

          if (isSelected) {
            cellClasses +=
              'bg-[#EA580C] dark:bg-[#F97316] text-white font-semibold cursor-pointer ';
          } else if (hasWorkout) {
            cellClasses +=
              'text-[#EA580C] dark:text-[#F97316] hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] font-semibold cursor-pointer ';
            if (isToday) {
              cellClasses += 'border border-[#EA580C] dark:border-[#F97316] ';
            }
          } else {
            cellClasses += 'text-[#6E6E73] dark:text-[#8E8E93] font-normal ';
            if (isToday) {
              cellClasses +=
                'border border-[#E5E5EA] dark:border-[#222225] text-[#111113] dark:text-[#FFFFFF] font-semibold ';
            }
          }

          return (
            <button
              key={cell.key}
              type="button"
              disabled={!hasWorkout}
              onClick={() => {
                if (!hasWorkout) return;
                onSelectDate(isSelected ? null : cell.iso);
              }}
              aria-pressed={hasWorkout ? isSelected : undefined}
              aria-label={
                hasWorkout
                  ? `${cell.day} ${MONTH_NAMES_IT[viewMonth]} ${viewYear}, ${workoutCount} ${
                      workoutCount === 1 ? 'allenamento' : 'allenamenti'
                    }${isToday ? ' (Oggi)' : ''}`
                  : `${cell.day} ${MONTH_NAMES_IT[viewMonth]} ${viewYear}${isToday ? ' (Oggi)' : ''}`
              }
              className={cellClasses}
            >
              <span className="leading-none">{cell.day}</span>
              {hasWorkout ? (
                <span className="flex items-center gap-0.5 h-1" aria-hidden="true">
                  <span
                    className={`w-1 h-1 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-[#EA580C] dark:bg-[#F97316]'
                    }`}
                  />
                  {workoutCount > 1 && (
                    <span
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? 'bg-white/75' : 'bg-[#EA580C]/65 dark:bg-[#F97316]/65'
                      }`}
                    />
                  )}
                </span>
              ) : (
                <span className="h-1" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Legend + Quick Reset Filter */}
      <div className="pt-2.5 border-t border-[#E5E5EA] dark:border-[#222225] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C] dark:bg-[#F97316]" />
            <span>Allenamento</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] border border-[#6E6E73] dark:border-[#8E8E93]" />
            <span>Oggi</span>
          </span>
        </div>

        {selectedDate && (
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#EA580C] dark:text-[#F97316] hover:opacity-80 transition-opacity cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            <span>Mostra tutti</span>
          </button>
        )}
      </div>
    </section>
  );
}
