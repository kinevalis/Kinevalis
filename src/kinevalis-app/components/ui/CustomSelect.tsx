import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useKvoTheme } from '../../context/KvoThemeContext';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  /** Optional subtle group heading displayed above contiguous items with the same group */
  group?: string;
  /** Optional hex color dot shown to the left of the label (e.g. training categories) */
  dotHex?: string;
  /** Disable selecting this option */
  disabled?: boolean;
}

interface CustomSelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: Array<CustomSelectOption<T>>;
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** Compact height variant for dense toolbars/rows vs standard form controls */
  size?: 'xs' | 'sm' | 'md';
  /** Visual accent state for active filters or validation errors */
  tone?: 'default' | 'active-orange' | 'active-solid' | 'error';
  /** Additional classes applied to the trigger button wrapper */
  className?: string;
  /** Minimum dropdown panel width in px (auto-clamped to mobile viewport margins) */
  minMenuWidth?: number;
  /** Optional custom display text when closed (defaults to selected option's label) */
  triggerLabel?: string;
  /** Optional corner radius preset to match outer main cards ('2xl') vs compact controls ('xl') */
  rounded?: 'xl' | '2xl';
}

interface FloatingPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const VIEWPORT_MARGIN = 12;
const MENU_GAP = 6;
const DEFAULT_MAX_HEIGHT = 240;

export function CustomSelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  placeholder = 'Seleziona...',
  disabled = false,
  ariaLabel,
  size = 'md',
  tone = 'default',
  className = '',
  minMenuWidth = 0,
  triggerLabel,
  rounded = 'xl',
}: CustomSelectProps<T>) {
  const { isKvoTheme, activeSection, palette } = useKvoTheme();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<FloatingPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const kvoSectionAccent = useMemo(() => {
    if (activeSection === 'allenamento') {
      return { color: palette.allenamento, soft: palette.allenamentoSoft };
    }
    if (activeSection === 'nutrizione') {
      return { color: palette.nutrizione, soft: palette.nutrizioneSoft };
    }
    return { color: palette.valutazione, soft: palette.valutazioneSoft };
  }, [activeSection, palette]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const maxAllowedWidth = Math.max(120, viewportW - VIEWPORT_MARGIN * 2);
    const desiredWidth = Math.max(rect.width, minMenuWidth);
    const width = Math.min(desiredWidth, maxAllowedWidth);

    // Clamp horizontally so the panel never overflows left or right viewport edges
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(rect.left, viewportW - width - VIEWPORT_MARGIN)
    );

    const spaceBelow = viewportH - rect.bottom - MENU_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;

    if (openUpward) {
      setPos({
        left,
        width,
        bottom: viewportH - rect.top + MENU_GAP,
        maxHeight: Math.max(120, Math.min(DEFAULT_MAX_HEIGHT, spaceAbove)),
      });
    } else {
      setPos({
        left,
        width,
        top: rect.bottom + MENU_GAP,
        maxHeight: Math.max(120, Math.min(DEFAULT_MAX_HEIGHT, spaceBelow)),
      });
    }
  }, [minMenuWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  // Reposition on window resize / ancestor scroll; close on outside click or Escape
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = (e: Event) => {
      // Allow scrolling inside the dropdown list itself without closing or jumping
      if (e.type === 'scroll' && menuRef.current && e.target instanceof Node) {
        if (menuRef.current.contains(e.target)) return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  // Scroll active option into view smoothly when opening
  useEffect(() => {
    if (!open || !menuRef.current) return;
    const activeEl = menuRef.current.querySelector<HTMLElement>('[aria-selected="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [open]);

  const triggerRadiusClass = rounded === '2xl' ? 'rounded-2xl' : size === 'xs' ? 'rounded-lg' : 'rounded-xl';
  const menuRadiusClass = rounded === '2xl' ? 'rounded-2xl' : 'rounded-xl';

  const sizeClasses =
    size === 'xs'
      ? `h-8 px-2.5 py-1 text-[11.5px] ${triggerRadiusClass} gap-1.5`
      : size === 'sm'
      ? `h-9 px-3 py-1.5 text-[12px] ${triggerRadiusClass} gap-2`
      : `h-10 px-3.5 py-2.5 text-[13px] ${triggerRadiusClass} gap-2`;

  const toneClasses =
    tone === 'error'
      ? 'bg-white dark:bg-[#121212] border border-red-600 dark:border-[#F87171] text-red-700 dark:text-[#F87171]'
      : tone === 'active-orange'
      ? 'bg-orange-50 dark:bg-[#F97316]/15 border border-orange-300 dark:border-[#F97316]/50 text-orange-800 dark:text-[#FB923C]'
      : tone === 'active-solid'
      ? 'bg-slate-800 dark:bg-white border border-slate-800 dark:border-white text-white dark:text-[#000000]'
      : rounded === '2xl'
      ? 'bg-white dark:bg-[#1C1C1E] border border-slate-200 dark:border-[#2C2C2E] text-slate-900 dark:text-white hover:bg-slate-50 hover:border-slate-300 dark:hover:bg-[#232326]'
      : 'bg-white dark:bg-[#121212] border border-slate-200/90 dark:border-white/10 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-50 hover:border-slate-300 dark:hover:bg-[#1A1A1D]';

  const kvoTriggerStyle: React.CSSProperties | undefined = useMemo(() => {
    if (!isKvoTheme) return undefined;
    if (tone === 'error') {
      return {
        backgroundColor: palette.subBg,
      };
    }
    if (tone === 'active-orange') {
      return {
        backgroundColor: palette.allenamentoSoft,
        borderColor: palette.allenamento,
        color: palette.allenamento,
      };
    }
    if (tone === 'active-solid') {
      return {
        backgroundColor: palette.textPrimary,
        borderColor: palette.textPrimary,
        color: palette.pageBg,
      };
    }
    return {
      backgroundColor: palette.subBg,
      borderColor: palette.subBorder,
      color: palette.textPrimary,
    };
  }, [isKvoTheme, tone, palette]);

  const displayText = triggerLabel ?? selectedOption?.label ?? placeholder;
  const isShowingPlaceholder = !triggerLabel && !selectedOption;

  // Render grouped/ungrouped rows cleanly
  const renderedRows = useMemo(() => {
    const elements: React.ReactNode[] = [];
    let lastGroup: string | undefined = undefined;

    options.forEach((opt, idx) => {
      if (opt.group && opt.group !== lastGroup) {
        lastGroup = opt.group;
        elements.push(
          <div
            key={`grp_${opt.group}_${idx}`}
            style={
              isKvoTheme
                ? {
                    backgroundColor: palette.subBg,
                    color: palette.textSecondary,
                  }
                : undefined
            }
            className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8E8E93] bg-slate-50 dark:bg-[#18181B] select-none"
          >
            {opt.group}
          </div>
        );
      }

      const isSelected = opt.value === value;
      elements.push(
        <button
          key={`${opt.value}_${idx}`}
          type="button"
          role="option"
          aria-selected={isSelected}
          disabled={opt.disabled}
          onClick={() => {
            if (opt.disabled) return;
            onChange(opt.value);
            setOpen(false);
          }}
          style={
            isKvoTheme
              ? opt.disabled
                ? { color: palette.textSecondary }
                : isSelected
                ? {
                    backgroundColor: kvoSectionAccent.soft,
                    color: kvoSectionAccent.color,
                  }
                : {
                    color: palette.textPrimary,
                  }
              : undefined
          }
          className={`w-full px-3.5 py-2.5 text-left text-[12.5px] flex items-center justify-between gap-2.5 transition-colors ${
            opt.disabled
              ? 'opacity-40 cursor-not-allowed text-slate-400 dark:text-[#8E8E93]'
              : isSelected
              ? 'bg-emerald-50/90 dark:bg-white/[0.06] text-emerald-800 dark:text-[#10B981] font-semibold cursor-pointer'
              : 'text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-100/80 dark:hover:bg-white/[0.06] cursor-pointer'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            {opt.dotHex && (
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: opt.dotHex }}
                aria-hidden="true"
              />
            )}
            <span className="truncate">{opt.label}</span>
          </span>
          {isSelected && (
            <Check
              style={isKvoTheme ? { color: kvoSectionAccent.color } : undefined}
              className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981] shrink-0"
              strokeWidth={2.25}
              aria-hidden="true"
            />
          )}
        </button>
      );
    });

    return elements;
  }, [options, value, onChange, isKvoTheme, palette, kvoSectionAccent]);

  return (
    <div className={`relative min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        style={kvoTriggerStyle}
        className={`w-full flex items-center justify-between font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:focus-visible:ring-white/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${sizeClasses} ${toneClasses}`}
      >
        <span className="flex items-center gap-1.5 min-w-0 flex-1">
          {selectedOption?.dotHex && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.dotHex }}
              aria-hidden="true"
            />
          )}
          <span
            style={
              isKvoTheme && isShowingPlaceholder
                ? { color: palette.textSecondary }
                : undefined
            }
            className={`truncate text-left ${
              isShowingPlaceholder
                ? 'text-slate-500/80 dark:text-[#8E8E93]/70 font-normal'
                : ''
            }`}
          >
            {displayText}
          </span>
        </span>
        <ChevronDown
          strokeWidth={2}
          aria-hidden="true"
          style={
            isKvoTheme
              ? {
                  color:
                    tone === 'active-solid'
                      ? palette.pageBg
                      : tone === 'active-orange'
                      ? palette.allenamento
                      : palette.textSecondary,
                }
              : undefined
          }
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            tone === 'active-solid'
              ? 'text-white/80 dark:text-[#000000]/75'
              : 'text-slate-500 dark:text-[#8E8E93]'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              left: pos.left,
              width: pos.width,
              ...(pos.top !== undefined ? { top: pos.top } : {}),
              ...(pos.bottom !== undefined ? { bottom: pos.bottom } : {}),
              ...(isKvoTheme
                ? {
                    backgroundColor: palette.cardBg,
                    borderColor: palette.cardBorder,
                  }
                : {}),
            }}
            className={`z-[80] ${menuRadiusClass} ${
              rounded === '2xl'
                ? 'bg-white dark:bg-[#1C1C1E] border border-slate-200 dark:border-[#2C2C2E] shadow-xl dark:shadow-2xl'
                : 'bg-white dark:bg-[#111111] border border-slate-200/90 dark:border-white/10 shadow-lg dark:shadow-2xl'
            } overflow-hidden`}
          >
            <div
              style={{
                maxHeight: pos.maxHeight,
                ...(isKvoTheme ? { borderColor: palette.cardBorder } : {}),
              }}
              className="overflow-y-auto no-scrollbar divide-y divide-slate-200/70 dark:divide-white/5"
            >
              {renderedRows.length > 0 ? (
                renderedRows
              ) : (
                <div
                  style={isKvoTheme ? { color: palette.textSecondary } : undefined}
                  className="px-3.5 py-3 text-[12px] text-slate-500 dark:text-[#8E8E93]"
                >
                  Nessuna opzione disponibile
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
