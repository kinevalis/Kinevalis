import type React from 'react';

const ALLOWED_CONTROL_KEYS = new Set([
  'Backspace',
  'Delete',
  'Tab',
  'Enter',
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

/**
 * Keeps only positive integer digits (0-9).
 * Strips letters (including e/E), signs (+/-), decimals, spaces, and symbols.
 * If `max` is provided, rejects values strictly greater than `max` by returning `previousValue`.
 */
export function sanitizeIntegerInput(
  raw: string,
  max?: number,
  previousValue = ''
): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits === '') return '';

  if (max !== undefined) {
    const num = Number(digits);
    if (!Number.isFinite(num) || num > max) {
      return previousValue;
    }
  }

  return digits;
}

/**
 * Keeps digits (0-9) and at most one decimal separator ('.' or ',').
 * Strips letters (including e/E), signs (+/-), spaces, and symbols.
 * If `max` is provided, rejects values strictly greater than `max` (and trailing decimals on `max`)
 * by returning `previousValue`.
 */
export function sanitizeDecimalInput(
  raw: string,
  max?: number,
  previousValue = ''
): string {
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  let hasSeparator = false;
  let result = '';

  for (const ch of cleaned) {
    if (ch === '.' || ch === ',') {
      if (!hasSeparator) {
        hasSeparator = true;
        result += ch;
      }
    } else {
      result += ch;
    }
  }

  if (result === '' || result === '.' || result === ',') {
    return result;
  }

  if (max !== undefined) {
    const normalized = result.replace(',', '.');
    if (normalized.endsWith('.')) {
      const intPart = Number(normalized.slice(0, -1));
      if (!Number.isFinite(intPart) || intPart >= max) {
        return previousValue;
      }
      return result;
    }
    const num = Number(normalized);
    if (!Number.isFinite(num) || num > max) {
      return previousValue;
    }
  }

  return result;
}

/**
 * Final save-time guard to ensure persisted numeric strings respect [0, max].
 */
export function clampNumericString(
  raw: string,
  max: number,
  allowDecimal: boolean
): string {
  const cleaned = allowDecimal
    ? sanitizeDecimalInput(raw)
    : sanitizeIntegerInput(raw);
  if (!cleaned || cleaned === '.' || cleaned === ',') return '';
  const normalized = cleaned.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return '';
  if (num > max) return String(max);
  return cleaned;
}

export const MAX_HEIGHT_CM = 220;
export const MAX_BODY_WEIGHT_KG = 150;
export const HEIGHT_MAX_ERROR = 'Altezza massima consentita: 220 cm';
export const WEIGHT_MAX_ERROR = 'Peso massimo consentito: 150 kg';

/**
 * Sanitizes a decimal input and immediately clamps any numeric value strictly
 * greater than `max` (or trailing decimal at/above `max`) to `String(max)`.
 */
export function sanitizeClampedDecimalInput(raw: string, max: number): string {
  const cleaned = sanitizeDecimalInput(raw);
  if (cleaned === '' || cleaned === '.' || cleaned === ',') {
    return cleaned;
  }
  const normalized = cleaned.replace(',', '.');
  if (normalized.endsWith('.')) {
    const intPart = Number(normalized.slice(0, -1));
    if (Number.isFinite(intPart) && intPart >= max) {
      return String(max);
    }
    return cleaned;
  }
  const num = Number(normalized);
  if (!Number.isFinite(num)) return '';
  if (num > max) {
    return String(max);
  }
  return cleaned;
}

/**
 * Immediate auto-clamping handler for height inputs (max 220 cm).
 * Synchronizes both the visible DOM input value and the returned React state
 * string so typing any value above 220 (e.g. 225) instantly becomes "220".
 */
export function sanitizeClampedHeightChange(
  event: React.ChangeEvent<HTMLInputElement>
): string {
  const clamped = sanitizeClampedDecimalInput(event.target.value, MAX_HEIGHT_CM);
  if (event.target.value !== clamped) {
    event.target.value = clamped;
  }
  return clamped;
}

/**
 * Returns true if the numeric value represented by `raw` strictly exceeds `max`.
 */
export function exceedsNumericLimit(raw: string, max: number): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '.' || trimmed === ',') return false;
  const num = Number(trimmed.replace(',', '.'));
  return Number.isFinite(num) && num > max;
}

/**
 * Blocks invalid characters at keydown (e, E, +, -, letters, symbols,
 * and decimal separators on integer-only fields or duplicate separators).
 */
export function blockInvalidNumericKeyDown(
  e: React.KeyboardEvent<HTMLInputElement>,
  allowDecimal: boolean
): void {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (ALLOWED_CONTROL_KEYS.has(e.key)) return;

  if (e.key.length === 1) {
    if (e.key >= '0' && e.key <= '9') return;

    if (allowDecimal && (e.key === '.' || e.key === ',')) {
      const input = e.currentTarget;
      const val = input.value;
      if (input.type === 'number') {
        if (!val.includes('.') && !val.includes(',')) {
          return;
        }
      } else {
        const start = input.selectionStart ?? val.length;
        const end = input.selectionEnd ?? val.length;
        const remaining = val.slice(0, start) + val.slice(end);
        if (!remaining.includes('.') && !remaining.includes(',')) {
          return;
        }
      }
    }

    e.preventDefault();
  }
}
