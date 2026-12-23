import React, { useEffect, useMemo, useState } from 'react';
import { CustomSelect } from './CustomSelect';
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
        <CustomSelect
          id={`${idPrefix}-day`}
          ariaLabel="Giorno di nascita"
          value={day}
          disabled={disabled}
          placeholder="Giorno"
          size="md"
          minMenuWidth={92}
          className="tabular-nums"
          onChange={(val) => emitNormalized(val, month, year)}
          options={days.map((d) => ({
            value: String(d),
            label: String(d).padStart(2, '0'),
          }))}
        />

        {/* Mese */}
        <CustomSelect
          id={`${idPrefix}-month`}
          ariaLabel="Mese di nascita"
          value={month}
          disabled={disabled}
          placeholder="Mese"
          size="md"
          minMenuWidth={132}
          onChange={(val) => emitNormalized(day, val, year)}
          options={ITALIAN_MONTHS.map((m) => {
            const isFutureMonth =
              selectedYearNum !== null &&
              selectedYearNum === today.year &&
              m.value > today.month;
            return {
              value: String(m.value),
              label: m.label,
              disabled: isFutureMonth,
            };
          })}
        />

        {/* Anno (1926–2026) */}
        <CustomSelect
          id={`${idPrefix}-year`}
          ariaLabel="Anno di nascita"
          value={year}
          disabled={disabled}
          placeholder="Anno"
          size="md"
          minMenuWidth={100}
          className="tabular-nums"
          onChange={(val) => emitNormalized(day, month, val)}
          options={years.map((y) => ({
            value: String(y),
            label: String(y),
            disabled: y > today.year,
          }))}
        />
      </div>
    </div>
  );
}
