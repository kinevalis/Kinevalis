import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export type PreviewTone =
  | 'neutral'
  | 'emerald'
  | 'green'
  | 'yellow'
  | 'blue'
  | 'orange'
  | 'amber'
  | 'red';

interface AccordionCardProps {
  title: string;
  subtitle?: string;
  preview?: string;
  previewTone?: PreviewTone;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  /** Set true when children manage their own internal dividers/padding */
  noPadding?: boolean;
  children: React.ReactNode;
}

const PREVIEW_TONE_CLASSES: Record<PreviewTone, string> = {
  neutral: 'text-slate-600 dark:text-[#8E8E93]',
  emerald: 'text-emerald-700 dark:text-[#10B981]',
  green: 'text-green-700 dark:text-[#22C55E]',
  yellow: 'text-amber-700 dark:text-[#FACC15]',
  blue: 'text-blue-700 dark:text-[#3B82F6]',
  orange: 'text-orange-700 dark:text-[#F97316]',
  amber: 'text-amber-700 dark:text-[#F59E0B]',
  red: 'text-red-700 dark:text-[#EF4444]',
};

/**
 * Uniform collapsible Accordion panel shared across the entire Kinevalis interface:
 * 1px hairline border, 12px soft corners, title on left, concise live preview + chevron on right.
 * Closed by default to eliminate visual overload on mobile and desktop.
 */
export function AccordionCard({
  title,
  subtitle,
  preview,
  previewTone = 'neutral',
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  noPadding = false,
  children,
}: AccordionCardProps) {
  const [internalOpen, setInternalOpen] = useState<boolean>(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <section
      className={`rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none ${
        isOpen ? 'overflow-visible' : 'overflow-hidden'
      }`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className={`w-full min-h-[54px] px-4 py-3.5 flex items-start sm:items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer ${
          isOpen ? 'rounded-t-xl' : 'rounded-xl'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white leading-snug break-words">
            {title}
          </div>
          {subtitle && (
            <div className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5 break-words">
              {subtitle}
            </div>
          )}
          {preview && (
            <div
              className={`sm:hidden text-xs font-medium tabular-nums leading-snug mt-1.5 ${PREVIEW_TONE_CLASSES[previewTone]}`}
            >
              {preview}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:max-w-[44%] pt-0.5 sm:pt-0">
          {preview && (
            <span
              className={`hidden sm:inline-block text-xs font-medium tabular-nums truncate ${PREVIEW_TONE_CLASSES[previewTone]}`}
            >
              {preview}
            </span>
          )}
          <ChevronDown
            strokeWidth={1.75}
            className={`w-4 h-4 text-slate-500 dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {isOpen && (
        <div
          className={`border-t border-slate-200/90 dark:border-[#222225] ${
            noPadding ? '' : 'p-4'
          }`}
        >
          {children}
        </div>
      )}
    </section>
  );
}
