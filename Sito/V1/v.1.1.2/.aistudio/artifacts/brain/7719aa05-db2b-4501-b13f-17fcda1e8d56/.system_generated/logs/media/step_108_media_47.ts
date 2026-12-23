import React from 'react';
import type { SyncStatus } from '../../types/anthropometry';

interface SyncStatusDotProps {
  status: SyncStatus;
}

const STATUS_META: Record<
  SyncStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  synced: {
    label: 'Sincronizzato',
    dotClass: 'bg-[#10B981]',
    textClass: 'text-[#6E6E73] dark:text-[#8E8E93]',
  },
  syncing: {
    label: 'Sincronizzazione...',
    dotClass: 'bg-[#F59E0B] animate-pulse',
    textClass: 'text-[#6E6E73] dark:text-[#8E8E93]',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-[#8E8E93]',
    textClass: 'text-[#6E6E73] dark:text-[#8E8E93]',
  },
};

export function SyncStatusDot({ status }: SyncStatusDotProps) {
  const meta = STATUS_META[status];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Stato cloud: ${meta.label}`}
      title={meta.label}
      className="inline-flex items-center gap-1.5 px-1.5 sm:px-2 h-8 rounded-[8px] select-none shrink-0"
    >
      <span
        aria-hidden="true"
        className={`h-[7px] w-[7px] rounded-full shrink-0 ${meta.dotClass}`}
      />
      <span
        className={`hidden sm:inline text-[11px] font-medium tracking-tight whitespace-nowrap ${meta.textClass}`}
      >
        {meta.label}
      </span>
    </div>
  );
}
