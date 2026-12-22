import type React from 'react';

/**
 * Formats a proper name (first name or last name) so the first letter of each
 * word/segment is uppercase and all subsequent letters are lowercase.
 *
 * Handles compound names separated by spaces, hyphens, or apostrophes
 * (e.g. "marco" -> "Marco", "MARCO" -> "Marco", "anna maria" -> "Anna Maria",
 * "d'angelo" -> "D'Angelo", "jean-luc" -> "Jean-Luc") without stripping spaces
 * while the user is still typing.
 */
export function formatProperName(raw: string): string {
  if (!raw) return '';
  const lowered = raw.toLocaleLowerCase('it-IT');
  return lowered.replace(
    /(^|[\s\-'’])(\p{L})/gu,
    (_match, sep: string, char: string) => `${sep}${char.toLocaleUpperCase('it-IT')}`
  );
}

/**
 * Trims leading/trailing whitespace, collapses internal multiple spaces, and
 * applies `formatProperName`. Use on `onBlur` and `onSubmit` when finalizing.
 */
export function finalizeProperName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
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
 * Controlled-input `onChange` helper that applies `formatProperName` while
 * preserving smooth caret/selection position when editing mid-word or on mobile.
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

  onFormattedValue(formatted);

  if (formatted !== raw && selStart !== null && selEnd !== null) {
    const delta = formatted.length - raw.length;
    const nextStart = Math.max(0, Math.min(formatted.length, selStart + delta));
    const nextEnd = Math.max(0, Math.min(formatted.length, selEnd + delta));
    window.requestAnimationFrame(() => {
      if (document.activeElement === input) {
        try {
          input.setSelectionRange(nextStart, nextEnd);
        } catch {
          // Ignore browsers/input states that disallow selection ranges
        }
      }
    });
  }
}
