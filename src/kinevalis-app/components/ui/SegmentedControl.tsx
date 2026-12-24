import React from 'react';
import { useKvoTheme } from '../../context/KvoThemeContext';

export type SectionAccent = 'neutral' | 'blue' | 'orange' | 'emerald';

export interface SegmentedTabItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  indicator?: boolean;
}

interface SegmentedControlProps<T extends string> {
  items: Array<SegmentedTabItem<T>>;
  value: T;
  onChange: (next: T) => void;
  accent?: SectionAccent;
  ariaLabel: string;
}

const ACTIVE_TEXT_BY_ACCENT: Record<SectionAccent, string> = {
  neutral: 'text-slate-800 dark:text-white',
  blue: 'text-blue-700 dark:text-[#3B82F6]',
  orange: 'text-orange-700 dark:text-[#F97316]',
  emerald: 'text-emerald-700 dark:text-[#10B981]',
};

const INDICATOR_BG_BY_ACCENT: Record<SectionAccent, string> = {
  neutral: 'bg-slate-800 dark:bg-white',
  blue: 'bg-blue-600 dark:bg-[#3B82F6]',
  orange: 'bg-orange-600 dark:bg-[#F97316]',
  emerald: 'bg-emerald-600 dark:bg-[#10B981]',
};

const GRID_COLS_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

/**
 * Uniform iOS-style horizontal Segmented Control shared across all multi-view modules
 * (Rilevazione, Allenamento, Nutrizione) for consistent height, radius, borders, and spacing.
 */
export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  accent = 'neutral',
  ariaLabel,
}: SegmentedControlProps<T>) {
  const { isKvoTheme, palette } = useKvoTheme();
  const colsClass = GRID_COLS_CLASS[items.length] ?? 'grid-cols-3';
  const activeTextClass = ACTIVE_TEXT_BY_ACCENT[accent];
  const indicatorBgClass = INDICATOR_BG_BY_ACCENT[accent];

  const kvoAccentColor =
    accent === 'blue'
      ? palette.valutazione
      : accent === 'orange'
      ? palette.allenamento
      : accent === 'emerald'
      ? palette.nutrizione
      : palette.textPrimary;

  const kvoAccentSoft =
    accent === 'blue'
      ? palette.valutazioneSoft
      : accent === 'orange'
      ? palette.allenamentoSoft
      : accent === 'emerald'
      ? palette.nutrizioneSoft
      : palette.cardBg;

  const kvoAccentBorder =
    accent === 'blue'
      ? palette.valutazione
      : accent === 'orange'
      ? palette.allenamento
      : accent === 'emerald'
      ? palette.nutrizione
      : palette.cardBorder;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={
        isKvoTheme
          ? {
              backgroundColor: palette.subBg,
              borderColor: palette.cardBorder,
            }
          : undefined
      }
      className={`grid ${colsClass} gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225]`}
    >
      {items.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            style={
              isKvoTheme
                ? active
                  ? {
                      backgroundColor: kvoAccentSoft,
                      borderColor: kvoAccentBorder,
                      color: kvoAccentColor,
                    }
                  : {
                      color: palette.textSecondary,
                      borderColor: 'transparent',
                    }
                : undefined
            }
            className={`min-h-[40px] px-2 rounded-[9px] text-xs sm:text-[13px] inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap truncate cursor-pointer ${
              isKvoTheme
                ? active
                  ? 'border font-semibold'
                  : 'border border-transparent font-medium hover:opacity-90'
                : active
                ? `bg-white dark:bg-[#1C1C1E] shadow-sm dark:shadow-none ${activeTextClass} font-semibold`
                : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            {item.shortLabel ? (
              <>
                <span className="sm:hidden truncate">{item.shortLabel}</span>
                <span className="hidden sm:inline truncate">{item.label}</span>
              </>
            ) : (
              <span className="truncate">{item.label}</span>
            )}
            {item.indicator && !active && (
              <span
                style={isKvoTheme ? { backgroundColor: kvoAccentColor } : undefined}
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${indicatorBgClass}`}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
