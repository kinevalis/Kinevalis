import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { LogOut } from 'lucide-react';
import type { AppRole } from '../types/anthropometry';

interface LogoutConfirmModalProps {
  open: boolean;
  role: AppRole;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  open,
  role,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      onClick={onCancel}
      className="fixed inset-0 z-[120] bg-black/65 dark:bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden shadow-2xl"
      >
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200/90 dark:border-[#222225] flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-slate-800 dark:text-white shrink-0">
            <LogOut strokeWidth={1.75} className="w-4 h-4" />
          </div>
          <h2
            id="logout-confirm-title"
            className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white"
          >
            Conferma uscita
          </h2>
        </div>

        <div className="px-4 sm:px-5 py-4 space-y-4">
          <p className="text-[13px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
            {role === 'operator'
              ? 'Vuoi uscire dalla Vista Operatore e tornare alla schermata di accesso iniziale?'
              : 'Vuoi uscire dal tuo profilo e tornare alla schermata di accesso iniziale?'}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[13px] font-medium text-slate-800 dark:text-white transition-colors cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="h-10 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold transition-colors cursor-pointer"
            >
              Esci
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
