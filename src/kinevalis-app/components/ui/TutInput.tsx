import React, { useEffect, useRef, useState } from 'react';

type TutSlots = [string, string, string, string];

const TUT_PLACEHOLDERS: TutSlots = ['3', '1', '1', '0'];
const TUT_ARIA_LABELS: TutSlots = [
  'TUT fase 1: eccentrica (0–10)',
  'TUT fase 2: pausa in basso (0–10)',
  'TUT fase 3: concentrica (0–10)',
  'TUT fase 4: pausa in alto (0–10)',
];

const MAX_TUT_PHASE = 10;

const ALLOWED_NAV_KEYS = new Set([
  'Backspace',
  'Delete',
  'Tab',
  'Escape',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'Unidentified',
  'Process',
]);

function clampTutDigit(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num) || num < 0) return '';
  return String(Math.min(MAX_TUT_PHASE, num));
}

export function parseTutToSlots(value: string): TutSlots {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return ['', '', '', ''];

  const parts = trimmed.includes('-')
    ? trimmed.split('-')
    : trimmed.split(/[\s/]+/);

  return [
    clampTutDigit(parts[0] ?? ''),
    clampTutDigit(parts[1] ?? ''),
    clampTutDigit(parts[2] ?? ''),
    clampTutDigit(parts[3] ?? ''),
  ];
}

export function serializeTutSlots(slots: TutSlots): string {
  if (slots.every((s) => s === '')) return '';
  return slots.map((s) => (s === '' ? '0' : clampTutDigit(s) || '0')).join('-');
}

export function normalizeTutString(value: string): string {
  return serializeTutSlots(parseTutToSlots(value));
}

interface TutInputProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

export function TutInput({
  id,
  value,
  onChange,
  size = 'md',
  className = '',
  ariaLabel = 'TUT (Time Under Tension)',
}: TutInputProps) {
  const [slots, setSlots] = useState<TutSlots>(() => parseTutToSlots(value));
  const lastEmittedRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([null, null, null, null]);

  // Sync external prop changes (e.g., loading saved routine or resetting) without clobbering active partial edits
  useEffect(() => {
    if (lastEmittedRef.current !== null && value === lastEmittedRef.current) {
      return;
    }
    setSlots(parseTutToSlots(value));
    lastEmittedRef.current = value;
  }, [value]);

  const focusSlot = (targetIndex: number) => {
    const clamped = Math.max(0, Math.min(3, targetIndex));
    window.requestAnimationFrame(() => {
      const el = inputRefs.current[clamped];
      if (el) {
        el.focus();
        el.select();
      }
    });
  };

  const commitSlots = (next: TutSlots) => {
    setSlots(next);
    const serialized = serializeTutSlots(next);
    lastEmittedRef.current = serialized;
    onChange(serialized);
  };

  const handleSlotChange = (index: number, rawValue: string) => {
    const prev = slots[index];
    const digits = rawValue.replace(/[^0-9]/g, '');

    // Field cleared
    if (digits === '') {
      const next: TutSlots = [...slots] as TutSlots;
      next[index] = '';
      commitSlots(next);
      return;
    }

    // Single digit typed (0–9)
    if (digits.length === 1) {
      const d = digits;
      const next: TutSlots = [...slots] as TutSlots;
      next[index] = d;
      commitSlots(next);

      const hasConfirmSeparator = rawValue.includes('-') || rawValue.includes(' ');
      // 2–9 cannot start any valid number <= 10 -> immediately advance to next slot
      // Also advance if a mobile virtual keyboard sent '-' or ' ' via onChange
      if (((d >= '2' && d <= '9') || hasConfirmSeparator) && index < 3) {
        focusSlot(index + 1);
      }
      // '0' and '1' stay in current slot awaiting optional second digit or confirmation key
      return;
    }

    // Multi-digit input inside a single slot (e.g., "03", "00", "10", "13", "15", etc.)
    const next: TutSlots = [...slots] as TutSlots;

    // Case 1: Leading '0' followed by another digit (e.g., "03" -> "3", "00" -> "0")
    if (prev === '0' && digits.startsWith('0')) {
      const parsedVal = Math.min(MAX_TUT_PHASE, parseInt(digits, 10));
      next[index] = String(parsedVal);
      commitSlots(next);
      if (index < 3) {
        focusSlot(index + 1);
      }
      return;
    }

    // Case 2: Leading '1' followed by second digit
    if (prev === '1' && digits.startsWith('1')) {
      const second = digits[1];
      if (second === '0') {
        // "10" -> valid max value, advance to next slot
        next[index] = '10';
        commitSlots(next);
        if (index < 3) {
          focusSlot(index + 1);
        }
        return;
      }

      if (second >= '2' && second <= '9' && index < 3) {
        // Confirm "1" in current slot and immediately place second digit (2–9) into next slot
        next[index] = '1';
        next[index + 1] = second;
        commitSlots(next);
        // Since second digit is 2–9, advance focus past it if another slot exists
        focusSlot(index + 1 < 3 ? index + 2 : index + 1);
        return;
      }

      // Any other value > 10 (e.g., "11", or "12" on the final slot) -> clamp strictly to 10
      next[index] = String(MAX_TUT_PHASE);
      commitSlots(next);
      if (index < 3) {
        focusSlot(index + 1);
      }
      return;
    }

    // Case 3: Any other multi-digit entry -> clamp strictly to [0, 10]
    const parsedVal = parseInt(digits, 10);
    if (Number.isFinite(parsedVal)) {
      next[index] = String(Math.min(MAX_TUT_PHASE, Math.max(0, parsedVal)));
      commitSlots(next);
      if (index < 3) {
        focusSlot(index + 1);
      }
    }
  };

  const handleSlotKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Confirm current slot ("0", "1", or any value) and move to next slot
    if (e.key === '-' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (index < 3) {
        focusSlot(index + 1);
      } else {
        inputRefs.current[index]?.blur();
      }
      return;
    }

    // Backspace on empty slot jumps back to previous slot
    if (e.key === 'Backspace' && slots[index] === '' && index > 0) {
      e.preventDefault();
      focusSlot(index - 1);
      return;
    }

    // Arrow key navigation across slots
    if (e.key === 'ArrowLeft' && index > 0) {
      const selStart = e.currentTarget.selectionStart ?? 0;
      const selEnd = e.currentTarget.selectionEnd ?? 0;
      if (selStart === 0 && selEnd === 0) {
        e.preventDefault();
        focusSlot(index - 1);
      }
      return;
    }
    if (e.key === 'ArrowRight' && index < 3) {
      const len = e.currentTarget.value.length;
      const selStart = e.currentTarget.selectionStart ?? len;
      if (selStart >= len) {
        e.preventDefault();
        focusSlot(index + 1);
      }
      return;
    }

    if (ALLOWED_NAV_KEYS.has(e.key)) return;

    // Allow only digits 0–9
    if (e.key.length === 1 && (e.key < '0' || e.key > '9')) {
      e.preventDefault();
    }
  };

  const handlePaste = (
    index: number,
    e: React.ClipboardEvent<HTMLInputElement>
  ) => {
    const text = e.clipboardData.getData('text').trim();
    if (!text) return;

    if (/[-/\s]/.test(text)) {
      e.preventDefault();
      const parsed = parseTutToSlots(text);
      commitSlots(parsed);
      focusSlot(3);
      return;
    }

    const digits = text.replace(/[^0-9]/g, '');
    if (!digits) {
      e.preventDefault();
      return;
    }

    e.preventDefault();
    handleSlotChange(index, digits);
  };

  const handleContainerBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (nextFocused && containerRef.current?.contains(nextFocused)) {
      return;
    }
    // Finalize partial slots to "X-X-X-X" on leaving the entire TUT widget (or keep all empty if untouched)
    if (slots.some((s) => s !== '') && slots.some((s) => s === '')) {
      const finalized: TutSlots = slots.map((s) => (s === '' ? '0' : s)) as TutSlots;
      commitSlots(finalized);
    }
  };

  const handleContainerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    e.preventDefault();
    const firstEmpty = slots.findIndex((s) => s === '');
    focusSlot(firstEmpty >= 0 ? firstEmpty : 0);
  };

  const sizeClasses =
    size === 'xs'
      ? 'h-6 px-1.5 text-[11px] rounded-md gap-0.5'
      : size === 'sm'
      ? 'h-8 px-2 text-[12px] rounded-lg gap-0.5'
      : 'h-9 px-2.5 text-[12px] rounded-lg gap-1';

  const slotWidthClass =
    size === 'xs' ? 'w-4' : size === 'sm' ? 'w-5' : 'w-6 sm:w-7';

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      onBlur={handleContainerBlur}
      onMouseDown={handleContainerMouseDown}
      className={`inline-flex items-center justify-center bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus-within:border-[#EA580C] dark:focus-within:border-[#F97316] transition-colors cursor-text ${sizeClasses} ${className}`}
    >
      {([0, 1, 2, 3] as const).map((slotIndex) => (
        <React.Fragment key={slotIndex}>
          <input
            ref={(el) => {
              inputRefs.current[slotIndex] = el;
            }}
            id={slotIndex === 0 ? id : undefined}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            aria-label={TUT_ARIA_LABELS[slotIndex]}
            value={slots[slotIndex]}
            placeholder={TUT_PLACEHOLDERS[slotIndex]}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => handleSlotKeyDown(slotIndex, e)}
            onChange={(e) => handleSlotChange(slotIndex, e.target.value)}
            onPaste={(e) => handlePaste(slotIndex, e)}
            className={`${slotWidthClass} bg-transparent text-center font-medium tabular-nums text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none selection:bg-[#EA580C]/20 dark:selection:bg-[#F97316]/30`}
          />
          {slotIndex < 3 && (
            <span
              aria-hidden="true"
              className="select-none font-semibold text-slate-400 dark:text-[#8E8E93]/70"
            >
              -
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
