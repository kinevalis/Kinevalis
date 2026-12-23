import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, Check, Copy, Link2, X } from 'lucide-react';
import type { OperatorProfile } from '../types/anthropometry';
import {
  formatAccessCodeInput,
  isValidClientCode,
  normalizeClientCode,
} from '../utils/authCodes';
import { getOperatorFullName } from '../utils/storage';

export type LinkClientByCodeResult =
  | { status: 'linked'; clientName: string }
  | { status: 'error'; message: string };

interface OperatorProfileModalProps {
  open: boolean;
  operator: OperatorProfile;
  onClose: () => void;
  onLinkClientByCode: (clientCode: string) => Promise<LinkClientByCodeResult>;
}

async function copyCodeToClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const input = document.createElement('input');
      input.value = value;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      return true;
    } catch {
      return false;
    }
  }
}

export function OperatorProfileModal({
  open,
  operator,
  onClose,
  onLinkClientByCode,
}: OperatorProfileModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [clientCodeInput, setClientCodeInput] = useState('');
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setCopiedCode(false);
      setClientCodeInput('');
      setLinking(false);
      setLinkError(null);
      setLinkSuccess(null);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !linking) {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, linking, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const fullName = getOperatorFullName(operator);

  const handleCopyOperatorCode = async () => {
    const ok = await copyCodeToClipboard(operator.operatorCode);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (linking) return;
    setLinkError(null);
    setLinkSuccess(null);

    const normalized = normalizeClientCode(clientCodeInput);
    setClientCodeInput(normalized);

    if (!isValidClientCode(normalized)) {
      setLinkError('Inserisci un Codice Cliente valido nel formato KVC-XXXXXX.');
      return;
    }

    setLinking(true);
    try {
      const result = await onLinkClientByCode(normalized);
      if (result.status === 'error') {
        setLinkError(result.message);
        return;
      }
      setClientCodeInput('');
      setLinkSuccess(`${result.clientName} collegato al tuo profilo Operatore.`);
    } finally {
      setLinking(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="operator-profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !linking) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[400px] rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Briefcase
              strokeWidth={1.75}
              className="w-4 h-4 text-[#111113] dark:text-white shrink-0"
            />
            <h2
              id="operator-profile-modal-title"
              className="text-[14px] font-semibold tracking-tight text-[#111113] dark:text-white truncate"
            >
              Profilo Operatore
            </h2>
          </div>
          <button
            type="button"
            disabled={linking}
            onClick={onClose}
            aria-label="Chiudi profilo Operatore"
            className="h-8 w-8 -mr-1.5 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            <X strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Operator Identity & Personal KVO-XXXXXX Code */}
          <div className="space-y-2.5">
            <div>
              <div className="text-[15px] font-semibold tracking-tight text-[#111113] dark:text-white">
                {fullName}
              </div>
              {operator.qualification && (
                <div className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                  {operator.qualification}
                </div>
              )}
            </div>

            <div className="rounded-[10px] bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#2C2C2E] px-3 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-[#6E6E73] dark:text-[#8E8E93]">
                  Il tuo Codice Operatore
                </div>
                <div className="text-[15px] font-semibold tracking-wider tabular-nums text-[#111113] dark:text-white select-all">
                  {operator.operatorCode}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyOperatorCode()}
                className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#2C2C2E] text-[12px] font-medium text-[#111113] dark:text-white hover:bg-[#EBEBF0] dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <Check strokeWidth={2} className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <Copy strokeWidth={1.75} className="w-3.5 h-3.5" />
                )}
                <span>{copiedCode ? 'Copiato' : 'Copia'}</span>
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]">
              Usa questo codice per accedere al tuo profilo da un altro PC oppure forniscilo ai clienti che si registrano in autonomia.
            </p>
          </div>

          {/* Link Existing Self-Registered Client via KVC-XXXXXX */}
          <form
            onSubmit={handleLinkSubmit}
            noValidate
            className="pt-4 border-t border-[#E5E5EA] dark:border-[#222225] space-y-2.5"
          >
            <div>
              <label
                htmlFor="op-link-client-code"
                className="block text-[12px] font-semibold text-[#111113] dark:text-white"
              >
                Collega cliente esistente
              </label>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                Inserisci il codice <span className="tabular-nums font-medium">KVC-XXXXXX</span> di un cliente già registrato su Smartphone.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="op-link-client-code"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                maxLength={10}
                value={clientCodeInput}
                onChange={(e) => {
                  setClientCodeInput(formatAccessCodeInput(e.target.value, 'KVC'));
                  setLinkError(null);
                  setLinkSuccess(null);
                }}
                placeholder="KVC-3P91R7"
                className="flex-1 min-w-0 h-10 px-3 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#111113] text-[14px] font-semibold tracking-wider tabular-nums text-[#111113] dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={linking}
                className="h-10 px-3.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Link2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>{linking ? 'Verifica...' : 'Collega'}</span>
              </button>
            </div>

            {linkError && (
              <p
                role="alert"
                className="text-[12px] font-medium text-[#DC2626] dark:text-[#EF4444]"
              >
                {linkError}
              </p>
            )}

            {linkSuccess && (
              <p
                role="status"
                className="text-[12px] font-medium text-[#059669] dark:text-[#10B981]"
              >
                {linkSuccess}
              </p>
            )}
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}
