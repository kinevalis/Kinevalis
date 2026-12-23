import React from 'react';

interface KinevalisMarkProps {
  className?: string;
}

/**
 * Official KINEVALIS geometric K/V symbol as a scalable inline SVG.
 * Uses fill="currentColor" with zero opaque background so it adapts
 * seamlessly to Light (#111113) and Dark (#FFFFFF) themes.
 */
export function KinevalisMark({ className = 'w-6 h-6' }: KinevalisMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Kinetic circular focal dot */}
      <circle cx="26.4" cy="19.4" r="6.9" />
      {/* Main flowing K/V sweep */}
      <path d="M0 0H9.6V29C9.6 37.4 13.8 41.8 20.5 41.8C26.2 41.8 30.2 39.3 35 34.5L58 11.5C64.5 5 70.6 0 80 0H100L0 100V83L28.5 54.5C24.4 56.9 19.6 58.7 14.8 58.7C5.2 58.7 0 53.2 0 44.5V0Z" />
      {/* Detached lower-right diagonal leg */}
      <path d="M57.7 56L100 98.3H71.5L43.8 70L57.7 56Z" />
    </svg>
  );
}

interface KinevalisWordmarkProps {
  className?: string;
  markClassName?: string;
  textClassName?: string;
  compactOnNarrow?: boolean;
}

/**
 * Horizontal KINEVALIS header lockup: geometric K/V mark paired with
 * uppercase geometric sans-serif wordmark (Plus Jakarta Sans).
 */
export function KinevalisWordmark({
  className = '',
  markClassName = 'w-[19px] h-[19px] sm:w-[22px] sm:h-[22px]',
  textClassName = 'text-[11.5px] sm:text-[14px] tracking-[0.1em] sm:tracking-[0.14em]',
  compactOnNarrow = false,
}: KinevalisWordmarkProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 sm:gap-2 text-slate-800 dark:text-[#FFFFFF] select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <KinevalisMark className={`${markClassName} shrink-0`} />
      <span
        className={`${
          compactOnNarrow ? 'hidden min-[400px]:inline ' : ''
        }font-display font-semibold uppercase leading-none ${textClassName}`}
      >
        KINEVALIS
      </span>
    </span>
  );
}
