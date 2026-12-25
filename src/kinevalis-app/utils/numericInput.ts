import type React from 'react';

export const MAX_HEIGHT_CM = 220;
export const MAX_BODY_WEIGHT_KG = 150;
export const HEIGHT_MAX_ERROR = `L'altezza non può superare ${MAX_HEIGHT_CM} cm.`;
export const WEIGHT_MAX_ERROR = `Il peso corporeo non può superare ${MAX_BODY_WEIGHT_KG} kg.`;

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
 * Returns true if the numeric value represented by `raw` strictly exceeds `max`.
 */
export function exceedsNumericLimit(raw: string, max: number): boolean {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || cleaned === '.') return false;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > max;
}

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
 * Sanitizes height input in real time during typing and auto-clamps to MAX_HEIGHT_CM (220 cm).
 */
export function sanitizeClampedHeightChange(
  eventOrRaw: React.ChangeEvent<HTMLInputElement> | string
): string {
  const raw = typeof eventOrRaw === 'string' ? eventOrRaw : eventOrRaw.target.value;
  const cleaned = sanitizeDecimalInput(raw);
  if (!cleaned || cleaned === '.' || cleaned === ',') return cleaned;

  const normalized = cleaned.replace(',', '.');
  if (normalized.endsWith('.')) {
    const intPart = Number(normalized.slice(0, -1));
    if (Number.isFinite(intPart) && intPart >= MAX_HEIGHT_CM) {
      return String(MAX_HEIGHT_CM);
    }
    return cleaned;
  }

  const num = Number(normalized);
  if (Number.isFinite(num) && num > MAX_HEIGHT_CM) {
    return String(MAX_HEIGHT_CM);
  }
  return cleaned;
}

/**
 * Keeps only non-negative integer digits (0-9) and immediately replaces
 * any numeric value strictly greater than `max` with `String(max)`.
 * Allows clearing the field to an empty string and rejects negative values.
 */
export function sanitizeClampedIntegerInput(raw: string, max: number): string {
  if (raw.trim().startsWith('-')) return '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits === '') return '';
  const num = Number(digits);
  if (!Number.isFinite(num) || num < 0) return '';
  if (num > max) return String(max);
  return digits;
}

/**
 * Keeps non-negative digits (0-9) and at most one decimal separator ('.' or ','),
 * immediately replacing any numeric value strictly greater than `max` (or trailing
 * separator on a value >= `max`) with `String(max)`.
 * Allows clearing the field to an empty string and rejects negative values.
 */
export function sanitizeClampedDecimalInput(raw: string, max: number): string {
  if (raw.trim().startsWith('-')) return '';
  const cleaned = sanitizeDecimalInput(raw);
  if (!cleaned || cleaned === '.' || cleaned === ',') return cleaned;

  const normalized = cleaned.replace(',', '.');
  if (normalized.endsWith('.')) {
    const intPart = Number(normalized.slice(0, -1));
    if (!Number.isFinite(intPart) || intPart < 0) return '';
    if (intPart >= max) return String(max);
    return cleaned;
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return '';
  if (num > max) return String(max);
  return cleaned;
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
      const start = input.selectionStart ?? val.length;
      const end = input.selectionEnd ?? val.length;
      const remaining = val.slice(0, start) + val.slice(end);
      if (!remaining.includes('.') && !remaining.includes(',')) {
        return;
      }
    }

    e.preventDefault();
  }
}
