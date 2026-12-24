import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, Check, Copy, KeyRound, Link2, Lock, X } from 'lucide-react';
import type { OperatorProfile } from '../types/anthropometry';
import {
  formatAccessCodeInput,
  isValidClientCode,
  isValidOperatorPin,
  normalizeClientCode,
  sanitizeOperatorPinInput,
} from '../utils/authCodes';
import {
  getOperatorFullName,
  MIN_PRIVATE_PASSWORD_LENGTH,
  sanitizePrivatePassword,
} from '../utils/storage';
import { OperatorPinField } from './ui/OperatorPinField';
import { PrivatePasswordField } from './ui/PrivatePasswordField';

export type LinkClientByCodeResult =
  | { status: 'linked'; clientName: string }
  | { status: 'error'; message: string };

interface OperatorProfileModalProps {
  open: boolean;
  operator: OperatorProfile;
  onClose: () => void;
  onLinkClientByCode: (clientCode: string) => Promise<LinkClientByCodeResult>;
  onUpdateOperatorPassword: (newPassword: string) => Promise<void>;
  onUpdateOperatorPin: (newPin: string) => Promise<void>;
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
  onUpdateOperatorPassword,
  onUpdateOperatorPin,
}: OperatorProfileModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [clientCodeInput, setClientCodeInput] = useState('');
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);

  const [passwordInput, setPasswordInput] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setCopiedCode(false);
      setClientCodeInput('');
      setLinking(false);
      setLinkError(null);
      setLinkSuccess(null);
      setPinInput('');
      setSavingPin(false);
      setPinError(null);
      setPinSuccess(null);
      setPasswordInput('');
      setSavingPassword(false);
      setPasswordError(null);
      setPasswordSuccess(null);
      return;
    }

    setPinInput(operator.pin ?? '');
    setPasswordInput(operator.privatePassword ?? '');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !linking && !savingPassword && !savingPin) {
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
  }, [open, linking, savingPassword, savingPin, operator.pin, operator.privatePassword, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const fullName = getOperatorFullName(operator);
  const isBusy = linking || savingPassword || savingPin;

  const handleCopyOperatorCode = async () => {
    const ok = await copyCodeToClipboard(operator.operatorCode);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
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

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setPinError(null);
    setPinSuccess(null);

    const cleanPin = sanitizeOperatorPinInput(pinInput);
    if (!isValidOperatorPin(cleanPin)) {
      setPinError('Inserisci un PIN numerico da 4 a 8 cifre (solo numeri 0–9).');
      return;
    }

    setSavingPin(true);
    try {
      await onUpdateOperatorPin(cleanPin);
      setPinInput(cleanPin);
      setPinSuccess('PIN Operatore salvato e sincronizzato.');
    } catch {
      setPinError('Impossibile aggiornare il PIN. Riprova.');
    } finally {
      setSavingPin(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    const clean = sanitizePrivatePassword(passwordInput);
    if (!clean || clean.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setPasswordError(
        `Inserisci una password privata di almeno ${MIN_PRIVATE_PASSWORD_LENGTH} caratteri.`
      );
      return;
    }

    setSavingPassword(true);
    try {
      await onUpdateOperatorPassword(clean);
      setPasswordInput(clean);
      setPasswordSuccess('Password privata aggiornata e sincronizzata.');
    } catch {
      setPasswordError('Impossibile aggiornare la password. Riprova.');
    } finally {
      setSavingPassword(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="operator-profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[420px] max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Briefcase
              strokeWidth={1.75}
              className="w-4 h-4 text-slate-800 dark:text-white shrink-0"
            />
            <h2
              id="operator-profile-modal-title"
              className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white truncate"
            >
              Profilo Operatore
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Chiudi profilo Operatore"
            className="h-8 w-8 -mr-1.5 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            <X strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Operator Identity & Personal KVO-XXXXXX Code */}
          <div className="space-y-2.5">
            <div>
              <div className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white">
                {fullName}
              </div>
              {operator.qualification && (
                <div className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                  {operator.qualification}
                </div>
              )}
            </div>

            <div className="rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] px-3 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  Il tuo Codice Operatore
                </div>
                <div className="text-[15px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white select-all">
                  {operator.operatorCode}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyOperatorCode()}
                className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <Check strokeWidth={2} className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" />
                ) : (
                  <Copy strokeWidth={1.75} className="w-3.5 h-3.5" />
                )}
                <span>{copiedCode ? 'Copiato' : 'Copia'}</span>
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
              Usa questo codice per accedere al tuo profilo da un altro PC oppure forniscilo ai clienti che si registrano in autonomia.
            </p>
          </div>

          {/* Personal Operator Access PIN (4–8 digits) */}
          <form
            onSubmit={handlePinSubmit}
            noValidate
            className="pt-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5"
          >
            <div>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-800 dark:text-white">
                <KeyRound strokeWidth={1.75} className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93]" />
                <span>PIN personale di accesso Operatore</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5 leading-relaxed">
                Richiesto insieme al codice{' '}
                <span className="tabular-nums font-medium">{operator.operatorCode}</span> per proteggere l&apos;accesso all&apos;Area Operatore.
              </p>
            </div>

            <OperatorPinField
              id="op-settings-pin"
              label={operator.pin ? 'PIN attuale / nuovo PIN (4–8 cifre)' : 'Imposta PIN Operatore (4–8 cifre)'}
              value={pinInput}
              onChange={(next) => {
                setPinInput(next);
                setPinError(null);
                setPinSuccess(null);
              }}
              placeholder="Da 4 a 8 cifre"
              disabled={isBusy}
              hasError={Boolean(pinError)}
              statusBadge={operator.pin ? 'set' : 'unset'}
            />

            <button
              type="submit"
              disabled={isBusy}
              className="w-full h-9 rounded-[10px] bg-slate-800 dark:bg-white text-white dark:text-[#111113] hover:opacity-90 text-[12px] font-semibold transition-opacity cursor-pointer disabled:opacity-50"
            >
              {savingPin ? 'Salvataggio...' : 'Salva PIN Operatore'}
            </button>

            {pinError && (
              <p
                role="alert"
                className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
              >
                {pinError}
              </p>
            )}

            {pinSuccess && (
              <p
                role="status"
                className="text-[12px] font-medium text-emerald-800 dark:text-[#10B981]"
              >
                {pinSuccess}
              </p>
            )}
          </form>

          {/* Private Password for Name + Password Access Recovery */}
          <form
            onSubmit={handlePasswordSubmit}
            noValidate
            className="pt-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5"
          >
            <div>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-800 dark:text-white">
                <Lock strokeWidth={1.75} className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93]" />
                <span>Password privata di recupero</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5 leading-relaxed">
                Ti permette di rientrare con Nome, Cognome e Password se dimentichi il codice{' '}
                <span className="tabular-nums font-medium">{operator.operatorCode}</span>.
              </p>
            </div>

            <PrivatePasswordField
              id="op-private-password"
              label={
                operator.privatePassword
                  ? 'Password attuale / nuova password'
                  : 'Imposta password privata'
              }
              value={passwordInput}
              onChange={(next) => {
                setPasswordInput(next);
                setPasswordError(null);
                setPasswordSuccess(null);
              }}
              placeholder={`Minimo ${MIN_PRIVATE_PASSWORD_LENGTH} caratteri`}
              autoComplete="new-password"
            />

            <button
              type="submit"
              disabled={isBusy}
              className="w-full h-9 rounded-[10px] bg-slate-800 dark:bg-white text-white dark:text-[#111113] hover:opacity-90 text-[12px] font-semibold transition-opacity cursor-pointer disabled:opacity-50"
            >
              {savingPassword ? 'Salvataggio...' : 'Salva password privata'}
            </button>

            {passwordError && (
              <p
                role="alert"
                className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
              >
                {passwordError}
              </p>
            )}

            {passwordSuccess && (
              <p
                role="status"
                className="text-[12px] font-medium text-emerald-800 dark:text-[#10B981]"
              >
                {passwordSuccess}
              </p>
            )}
          </form>

          {/* Link Existing Self-Registered Client via KVC-XXXXXX */}
          <form
            onSubmit={handleLinkSubmit}
            noValidate
            className="pt-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5"
          >
            <div>
              <label
                htmlFor="op-link-client-code"
                className="block text-[12px] font-semibold text-slate-800 dark:text-white"
              >
                Collega cliente esistente
              </label>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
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
                className="flex-1 min-w-0 h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-[14px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="h-10 px-3.5 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Link2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>{linking ? 'Verifica...' : 'Collega'}</span>
              </button>
            </div>

            {linkError && (
              <p
                role="alert"
                className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
              >
                {linkError}
              </p>
            )}

            {linkSuccess && (
              <p
                role="status"
                className="text-[12px] font-medium text-emerald-800 dark:text-[#10B981]"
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
