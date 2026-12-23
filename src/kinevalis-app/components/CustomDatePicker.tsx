import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { getTodayIsoDate } from '../utils/calculations';

interface CustomDatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  accent?: 'neutral' | 'blue';
  markedDates?: ReadonlySet<string> | readonly string[];
  maxDate?: string;
  disableFutureDates?: boolean;
}

const ITALIAN_MONTHS = [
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
] as const;

const ITALIAN_WEEKDAYS = [
  { short: 'L', full: 'Lunedì' },
  { short: 'M', full: 'Martedì' },
  { short: 'M', full: 'Mercoledì' },
  { short: 'G', full: 'Giovedì' },
  { short: 'V', full: 'Venerdì' },
  { short: 'S', full: 'Sabato' },
  { short: 'D', full: 'Domenica' },
] as const;

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) return null;
  const [year, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month: month - 1, day };
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatItalianLongDate(iso: string): string {
  const parsed = parseIsoParts(iso);
  if (!parsed) return 'Seleziona data';
  return `${parsed.day} ${ITALIAN_MONTHS[parsed.month]} ${parsed.year}`;
}

export function CustomDatePicker({
  value,
  onChange,
  ariaLabel = 'Seleziona data rilevazione',
  accent = 'neutral',
  markedDates,
  maxDate,
  disableFutureDates = false,
}: CustomDatePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false
  );
  const [desktopPos, setDesktopPos] = useState<{ top: number; left: number; width: number } | null>(
    null
  );

  const isBlue = accent === 'blue';

  const markedSet = useMemo(() => {
    if (!markedDates) return null;
    if (markedDates instanceof Set) return markedDates as ReadonlySet<string>;
    return new Set(markedDates);
  }, [markedDates]);

  const initialParts = useMemo(() => {
    return parseIsoParts(value) ?? parseIsoParts(getTodayIsoDate())!;
  }, [value]);

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);

  // Sync mobile viewport breakpoint (max-width: 640px)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Reset viewed month/year to selected value whenever picker opens or value changes
  useEffect(() => {
    const parsed = parseIsoParts(value);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [value, open]);

  // Lock background scroll while mobile modal is open
  useEffect(() => {
    if (!open || !isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, isMobile]);

  // Compute desktop portal coordinates so parent overflow-hidden never clips the calendar
  const updateDesktopPosition = useCallback(() => {
    if (!triggerRef.current || isMobile) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = Math.min(324, window.innerWidth - 24);
    const measuredHeight = popoverRef.current?.offsetHeight ?? 368;
    const gap = 6;

    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;

    let top = rect.bottom + gap;
    if (spaceBelow < measuredHeight && spaceAbove >= measuredHeight) {
      top = rect.top - gap - measuredHeight;
    } else if (spaceBelow < measuredHeight) {
      top = Math.max(12, window.innerHeight - measuredHeight - 12);
    }

    const left = Math.min(Math.max(12, rect.left), window.innerWidth - popoverWidth - 12);
    setDesktopPos({ top, left, width: popoverWidth });
  }, [isMobile]);

  useLayoutEffect(() => {
    if (!open || isMobile) return;
    updateDesktopPosition();
  }, [open, isMobile, viewMonth, viewYear, updateDesktopPosition]);

  useEffect(() => {
    if (!open || isMobile) return;
    const handleReposition = () => updateDesktopPosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, isMobile, updateDesktopPosition]);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target) ?? false;
      const inPopover = popoverRef.current?.contains(target) ?? false;
      if (!inTrigger && !inPopover) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const todayIso = getTodayIsoDate();
  const effectiveMaxDate = disableFutureDates
    ? maxDate && maxDate < todayIso
      ? maxDate
      : todayIso
    : maxDate ?? null;

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const jsDay = firstDayOfMonth.getDay();
    const mondayOffset = (jsDay + 6) % 7;

    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
    }> = [];

    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
    for (let i = mondayOffset - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      cells.push({
        iso: toIsoDate(prevMonthYear, prevMonthIdx, dayNum),
        day: dayNum,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, d),
        day: d,
        inCurrentMonth: true,
      });
    }

    const totalCells = Math.ceil(cells.length / 7) * 7;
    const nextMonthYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonthIdx = viewMonth === 11 ? 0 : viewMonth + 1;
    let nextDay = 1;
    while (cells.length < totalCells) {
      cells.push({
        iso: toIsoDate(nextMonthYear, nextMonthIdx, nextDay),
        day: nextDay,
        inCurrentMonth: false,
      });
      nextDay++;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const shiftYear = (delta: number) => {
    setViewYear((y) => y + delta);
  };

  const handleSelectDate = (iso: string) => {
    const liveTodayIso = getTodayIsoDate();
    const liveMaxDate = disableFutureDates
      ? maxDate && maxDate < liveTodayIso
        ? maxDate
        : liveTodayIso
      : maxDate ?? null;
    if (liveMaxDate && iso > liveMaxDate) {
      return;
    }
    onChange(iso);
    setOpen(false);
  };

  const handleSelectToday = () => {
    const today = getTodayIsoDate();
    if (maxDate && today > maxDate) {
      return;
    }
    onChange(today);
    setOpen(false);
  };

  const calendarContent = (
    <>
      {/* Navigation Header */}
      <div className="flex items-center justify-between gap-1 mb-2.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => shiftYear(-1)}
            aria-label="Anno precedente"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronsLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Mese precedente"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="text-[13px] sm:text-[14px] font-semibold text-slate-800 dark:text-[#FFFFFF] text-center tabular-nums">
          {ITALIAN_MONTHS[viewMonth]} {viewYear}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Mese successivo"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => shiftYear(1)}
            aria-label="Anno successivo"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronsRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Weekday Labels: L M M G V S D */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-1">
        {ITALIAN_WEEKDAYS.map((weekday) => (
          <div
            key={weekday.full}
            title={weekday.full}
            aria-label={weekday.full}
            className="h-7 flex items-center justify-center text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]"
          >
            {weekday.short}
          </div>
        ))}
      </div>

      {/* Full Month Days Grid (4–6 complete weeks) */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
        {calendarCells.map((cell) => {
          const isFutureDisabled = Boolean(effectiveMaxDate && cell.iso > effectiveMaxDate);
          const isSelected = !isFutureDisabled && cell.iso === value;
          const isToday = cell.iso === todayIso;
          const hasMarker = markedSet ? markedSet.has(cell.iso) : false;

          const dayStateClasses = isFutureDisabled
            ? 'opacity-30 text-slate-600 dark:text-[#8E8E93] cursor-not-allowed'
            : isSelected
            ? isBlue
              ? 'bg-[#2563EB] dark:bg-[#3B82F6] text-white font-semibold cursor-pointer'
              : 'bg-slate-800 dark:bg-white text-white dark:text-[#000000] font-semibold cursor-pointer'
            : isToday
            ? isBlue
              ? 'border border-[#2563EB] dark:border-[#3B82F6] text-blue-700 dark:text-[#3B82F6] font-semibold hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] cursor-pointer'
              : 'border border-slate-800 dark:border-[#FFFFFF] text-slate-800 dark:text-[#FFFFFF] font-semibold hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] cursor-pointer'
            : cell.inCurrentMonth
            ? 'text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] cursor-pointer'
            : 'text-slate-500/45 dark:text-[#8E8E93]/40 hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E]/60 cursor-pointer';

          const markerClasses = isSelected
            ? isBlue
              ? 'bg-white/90'
              : 'bg-white/90 dark:bg-[#000000]/80'
            : cell.inCurrentMonth
            ? isBlue
              ? 'bg-[#2563EB] dark:bg-[#3B82F6]'
              : 'bg-slate-800 dark:bg-white'
            : isBlue
            ? 'bg-[#2563EB]/40 dark:bg-[#3B82F6]/40'
            : 'bg-[#6E6E73]/40 dark:bg-[#8E8E93]/40';

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={isFutureDisabled}
              aria-disabled={isFutureDisabled}
              onClick={() => {
                if (isFutureDisabled) return;
                handleSelectDate(cell.iso);
              }}
              aria-label={
                isFutureDisabled
                  ? `${formatItalianLongDate(cell.iso)}, non selezionabile (data futura)`
                  : hasMarker
                  ? `${formatItalianLongDate(cell.iso)}, rilevazione salvata`
                  : formatItalianLongDate(cell.iso)
              }
              aria-pressed={isSelected}
              className={`relative min-h-[36px] h-9 w-full rounded-lg text-[13px] tabular-nums flex items-center justify-center transition-colors ${dayStateClasses}`}
            >
              <span className="leading-none">{cell.day}</span>
              {hasMarker && !isFutureDisabled && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${markerClasses}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Footer: Quick "Oggi" Action (+ Close on Mobile) */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate tabular-nums">
          Oggi: {formatItalianLongDate(todayIso)}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleSelectToday}
            className={`text-[12px] font-semibold hover:opacity-75 whitespace-nowrap cursor-pointer ${
              isBlue
                ? 'text-blue-700 dark:text-[#3B82F6]'
                : 'text-slate-800 dark:text-[#FFFFFF]'
            }`}
          >
            Oggi
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white whitespace-nowrap cursor-pointer"
            >
              Chiudi
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`h-9 rounded-[10px] bg-white dark:bg-[#111113] border px-3 text-[13px] font-medium text-slate-800 dark:text-[#FFFFFF] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
          open
            ? isBlue
              ? 'border-[#2563EB] dark:border-[#3B82F6]'
              : 'border-slate-800 dark:border-[#FFFFFF]'
            : 'border-slate-200/90 dark:border-[#222225] hover:border-slate-400 dark:hover:border-[#8E8E93]'
        }`}
      >
        <Calendar className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93] shrink-0" strokeWidth={1.75} />
        <span className="tabular-nums">{formatItalianLongDate(value)}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.75}
        />
      </button>

      {/* Mobile: Centered Fixed Modal via Portal (Zero Parent Clipping) */}
      {open &&
        isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4"
            onClick={() => setOpen(false)}
          >
            <div
              ref={popoverRef}
              role="dialog"
              aria-modal="true"
              aria-label="Calendario"
              onClick={(e) => e.stopPropagation()}
              className="w-[min(336px,calc(100vw-2rem))] h-auto max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-3.5 select-none shadow-2xl"
            >
              {calendarContent}
            </div>
          </div>,
          document.body
        )}

      {/* Desktop: Fixed Portal Popover Anchored to Trigger (Zero Parent Clipping) */}
      {open &&
        !isMobile &&
        desktopPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Calendario"
            style={{
              top: `${desktopPos.top}px`,
              left: `${desktopPos.left}px`,
              width: `${desktopPos.width}px`,
            }}
            className="fixed z-[90] h-auto overflow-visible rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-3.5 select-none shadow-xl"
          >
            {calendarContent}
          </div>,
          document.body
        )}
    </div>
  );
}
