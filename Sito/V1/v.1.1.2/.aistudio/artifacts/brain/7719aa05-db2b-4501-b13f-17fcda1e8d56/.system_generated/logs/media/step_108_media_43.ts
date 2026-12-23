import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  BIRTH_YEAR_MAX,
  BIRTH_YEAR_MIN,
  calculateAgeFromBirthDate,
  formatBirthDateIso,
  getDaysInMonth,
  getLocalDateParts,
  ITALIAN_MONTHS,
  parseBirthDateParts,
} from '../../utils/birthDate';

interface BirthDateSelectorProps {
  idPrefix: string;
  label?: string;
  required?: boolean;
  value: string; // YYYY-MM-DD or ''
  onChange: (nextIso: string) => void;
  legacyAgeFallback?: string;
  disabled?: boolean;
}

export function BirthDateSelector({
  idPrefix,
  label = 'Data di nascita',
  required = false,
  value,
  onChange,
  legacyAgeFallback,
  disabled = false,
}: BirthDateSelectorProps) {
  const initialParts = parseBirthDateParts(value);
  const [day, setDay] = useState<string>(() => (initialParts ? String(initialParts.day) : ''));
  const [month, setMonth] = useState<string>(() =>
    initialParts ? String(initialParts.month) : ''
  );
  const [year, setYear] = useState<string>(() => (initialParts ? String(initialParts.year) : ''));

  // Sync external value changes (e.g. switching client or resetting form)
  useEffect(() => {
    const parsed = parseBirthDateParts(value);
    if (parsed) {
      setDay(String(parsed.day));
      setMonth(String(parsed.month));
      setYear(String(parsed.year));
    } else if (!value) {
      setDay('');
      setMonth('');
      setYear('');
    }
  }, [value]);

  const today = getLocalDateParts();

  // Exact range 1926–2026 (descending so common birth years are reached quickly)
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = BIRTH_YEAR_MAX; y >= BIRTH_YEAR_MIN; y--) {
      list.push(y);
    }
    return list;
  }, []);

  const selectedYearNum = year ? Number(year) : null;
  const selectedMonthNum = month ? Number(month) : null;

  // Real calendar day count for chosen month/year (leap-year aware; allows 29 Feb until non-leap year chosen)
  const maxDayForSelection = useMemo(() => {
    if (selectedMonthNum === null) return 31;
    const refYear = selectedYearNum ?? 2024;
    let maxDay = getDaysInMonth(refYear, selectedMonthNum);
    if (selectedYearNum === today.year && selectedMonthNum === today.month) {
      maxDay = Math.min(maxDay, today.day);
    }
    return maxDay;
  }, [selectedYearNum, selectedMonthNum, today.year, today.month, today.day]);

  const days = useMemo(() => {
    const list: number[] = [];
    for (let d = 1; d <= maxDayForSelection; d++) {
      list.push(d);
    }
    return list;
  }, [maxDayForSelection]);

  const emitNormalized = (nextDayStr: string, nextMonthStr: string, nextYearStr: string) => {
    let dNum = nextDayStr ? Number(nextDayStr) : null;
    let mNum = nextMonthStr ? Number(nextMonthStr) : null;
    const yNum = nextYearStr ? Number(nextYearStr) : null;

    // Clamp future month when selecting current local year
    if (yNum !== null && yNum === today.year && mNum !== null && mNum > today.month) {
      mNum = today.month;
    }

    // Clamp day to valid calendar day (including leap years) and local today cap
    if (dNum !== null && mNum !== null) {
      const refYear = yNum ?? 2024;
      let maxDay = getDaysInMonth(refYear, mNum);
      if (yNum === today.year && mNum === today.month) {
        maxDay = Math.min(maxDay, today.day);
      }
      if (dNum > maxDay) {
        dNum = maxDay;
      }
    }

    const finalDayStr = dNum !== null ? String(dNum) : '';
    const finalMonthStr = mNum !== null ? String(mNum) : '';
    const finalYearStr = yNum !== null ? String(yNum) : '';

    setDay(finalDayStr);
    setMonth(finalMonthStr);
    setYear(finalYearStr);

    if (dNum !== null && mNum !== null && yNum !== null) {
      onChange(formatBirthDateIso(yNum, mNum, dNum));
    } else {
      onChange('');
    }
  };

  const liveAge = useMemo(() => calculateAgeFromBirthDate(value), [value]);

  const selectClass =
    'w-full h-10 appearance-none rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#111113] pl-3 pr-7 text-[13px] sm:text-[14px] font-medium tabular-nums text-[#111113] dark:text-[#FFFFFF] focus:outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer';

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
          {label}
          {required ? ' *' : ''}
        </span>
        {liveAge !== null ? (
          <span className="text-[11px] font-semibold tabular-nums text-[#2563EB] dark:text-[#3B82F6] shrink-0">
            {liveAge} {liveAge === 1 ? 'anno' : 'anni'}
          </span>
        ) : legacyAgeFallback ? (
          <span className="text-[11px] tabular-nums text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
            Età salvata: {legacyAgeFallback} anni
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-[0.82fr_1.32fr_0.96fr] gap-2">
        {/* Giorno */}
        <div className="relative flex items-center">
          <select
            id={`${idPrefix}-day`}
            aria-label="Giorno di nascita"
            value={day}
            disabled={disabled}
            onChange={(e) => emitNormalized(e.target.value, month, year)}
            className={`${selectClass} ${
              !day ? 'text-[#6E6E73]/75 dark:text-[#8E8E93]/70 font-normal' : ''
            }`}
          >
            <option value="">Giorno</option>
            {days.map((d) => (
              <option key={d} value={String(d)}>
                {String(d).padStart(2, '0')}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93]"
            strokeWidth={1.75}
          />
        </div>

        {/* Mese */}
        <div className="relative flex items-center">
          <select
            id={`${idPrefix}-month`}
            aria-label="Mese di nascita"
            value={month}
            disabled={disabled}
            onChange={(e) => emitNormalized(day, e.target.value, year)}
            className={`${selectClass} ${
              !month ? 'text-[#6E6E73]/75 dark:text-[#8E8E93]/70 font-normal' : ''
            }`}
          >
            <option value="">Mese</option>
            {ITALIAN_MONTHS.map((m) => {
              const isFutureMonth =
                selectedYearNum !== null &&
                selectedYearNum === today.year &&
                m.value > today.month;
              return (
                <option key={m.value} value={String(m.value)} disabled={isFutureMonth}>
                  {m.label}
                </option>
              );
            })}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93]"
            strokeWidth={1.75}
          />
        </div>

        {/* Anno (1926–2026) */}
        <div className="relative flex items-center">
          <select
            id={`${idPrefix}-year`}
            aria-label="Anno di nascita"
            value={year}
            disabled={disabled}
            onChange={(e) => emitNormalized(day, month, e.target.value)}
            className={`${selectClass} ${
              !year ? 'text-[#6E6E73]/75 dark:text-[#8E8E93]/70 font-normal' : ''
            }`}
          >
            <option value="">Anno</option>
            {years.map((y) => {
              const isFutureYear = y > today.year;
              return (
                <option key={y} value={String(y)} disabled={isFutureYear}>
                  {y}
                </option>
              );
            })}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 w-3.5 h-3.5 text-[#6E6E73] dark:text-[#8E8E93]"
            strokeWidth={1.75}
          />
        </div>
      </div>
    </div>
  );
}
