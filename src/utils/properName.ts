import type React from 'react';

/**
 * Strips any character other than Latin letters (including extended accented
 * letters such as à, è, é, ì, ò, ù and À–ÿ excluding math signs ×/÷),
 * spaces, and straight/curly apostrophes (' and ’).
 */
export function sanitizeProperNameChars(raw: string): string {
  return raw.replace(/[^a-zA-ZÀ-ÖØ-öø-ÿ'’\s]/g, '');
}

/**
 * Formats a proper name (first name or last name) so the first letter of each
 * word/segment is uppercase and all subsequent letters are lowercase.
 *
 * Only permits letters, accented letters, spaces, and apostrophes
 * (e.g. "marco" -> "Marco", "MARCO" -> "Marco", "anna maria" -> "Anna Maria",
 * "d'angelo" -> "D'Angelo", "niccolò" -> "Niccolò") without stripping spaces
 * while the user is still typing.
 */
export function formatProperName(raw: string): string {
  const allowed = sanitizeProperNameChars(raw);
  if (!allowed) return '';
  const lowered = allowed.toLocaleLowerCase('it-IT');
  return lowered.replace(
    /(^|[\s'’])(\p{L})/gu,
    (_match, sep: string, char: string) => `${sep}${char.toLocaleUpperCase('it-IT')}`
  );
}

/**
 * Trims leading/trailing whitespace, collapses internal multiple spaces, and
 * applies `formatProperName`. Use on `onBlur` and `onSubmit` when finalizing.
 */
export function finalizeProperName(raw: string): string {
  const cleaned = sanitizeProperNameChars(raw).trim().replace(/\s+/g, ' ');
  return formatProperName(cleaned);
}

/**
 * Normalizes a name part for mobile-safe, case-insensitive comparison
 * (trims whitespace, collapses repeated spaces, normalizes curly apostrophes,
 * and lowercases using Italian locale rules).
 */
export function normalizeNameForComparison(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[’‘`´]/g, "'")
    .toLocaleLowerCase('it-IT');
}

/**
 * Controlled-input `onChange` helper that immediately strips numbers/symbols
 * and applies `formatProperName`, keeping both React state and the visible DOM
 * input value synchronized while preserving caret position.
 */
export function applyProperNameInputChange(
  event: React.ChangeEvent<HTMLInputElement>,
  onFormattedValue: (formatted: string) => void
): void {
  const input = event.target;
  const raw = input.value;
  const selStart = input.selectionStart;
  const selEnd = input.selectionEnd;
  const formatted = formatProperName(raw);

  // Sync DOM value immediately so rejected characters never flash or linger even if React state is unchanged
  if (input.value !== formatted) {
    input.value = formatted;
  }

  onFormattedValue(formatted);

  if (formatted !== raw && selStart !== null && selEnd !== null) {
    const nextStart = sanitizeProperNameChars(raw.slice(0, selStart)).length;
    const nextEnd = sanitizeProperNameChars(raw.slice(0, selEnd)).length;
    window.requestAnimationFrame(() => {
      if (document.activeElement === input) {
        try {
          input.setSelectionRange(
            Math.max(0, Math.min(formatted.length, nextStart)),
            Math.max(0, Math.min(formatted.length, nextEnd))
          );
        } catch {
          // Ignore browsers/input states that disallow selection ranges
        }
      }
    });
  }
}
