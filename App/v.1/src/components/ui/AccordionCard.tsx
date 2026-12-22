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
  neutral: 'text-[#6E6E73] dark:text-[#8E8E93]',
  emerald: 'text-[#059669] dark:text-[#10B981]',
  green: 'text-[#16A34A] dark:text-[#22C55E]',
  yellow: 'text-[#CA8A04] dark:text-[#FACC15]',
  blue: 'text-[#2563EB] dark:text-[#3B82F6]',
  orange: 'text-[#EA580C] dark:text-[#F97316]',
  amber: 'text-[#B45309] dark:text-[#F59E0B]',
  red: 'text-[#DC2626] dark:text-[#EF4444]',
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
      className={`rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] ${
        isOpen ? 'overflow-visible' : 'overflow-hidden'
      }`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className={`w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F5F5F7]/60 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer ${
          isOpen ? 'rounded-t-xl' : 'rounded-xl'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="text-[13px] sm:text-sm font-semibold tracking-tight text-[#111113] dark:text-white truncate">
            {title}
          </div>
          {subtitle && (
            <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5 truncate">
              {subtitle}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 max-w-[48%]">
          {preview && (
            <span
              className={`text-xs font-medium tabular-nums truncate ${PREVIEW_TONE_CLASSES[previewTone]}`}
            >
              {preview}
            </span>
          )}
          <ChevronDown
            strokeWidth={1.75}
            className={`w-4 h-4 text-[#6E6E73] dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {isOpen && (
        <div
          className={`border-t border-[#E5E5EA] dark:border-[#222225] ${
            noPadding ? '' : 'p-4'
          }`}
        >
          {children}
        </div>
      )}
    </section>
  );
}
