import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, LogOut, Moon, ShieldOff, Sun } from 'lucide-react';
import type { ClientProfile, ThemeMode } from '../types/anthropometry';
import {
  formatAccessCodeInput,
  isValidClientCode,
  isValidFourDigitPin,
  normalizeClientCode,
  sanitizeFourDigitPinInput,
  verifyClientPin,
} from '../utils/authCodes';
import { scrollToTopInstant } from '../utils/scroll';
import { ClientAvatar } from './ui/ClientAvatar';
import { KinevalisWordmark } from './ui/KinevalisLogo';

interface ClientPinLockScreenProps {
  theme: ThemeMode;
  client: ClientProfile;
  onToggleTheme: () => void;
  onUnlocked: () => void;
  onResetPinWithCode: (newPin: string | null) => Promise<void>;
  onLogout: () => void;
}

export function ClientPinLockScreen({
  theme,
  client,
  onToggleTheme,
  onUnlocked,
  onResetPinWithCode,
  onLogout,
}: ClientPinLockScreenProps) {
  const [mode, setMode] = useState<'unlock' | 'recover_code' | 'recover_set_pin'>('unlock');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [newPinError, setNewPinError] = useState<string | null>(null);
  const [savingReset, setSavingReset] = useState(false);

  const pinInputRef = useRef<HTMLInputElement>(null);
  const wrongPinTimerRef = useRef<number | null>(null);

  const clearWrongPinTimer = () => {
    if (wrongPinTimerRef.current !== null) {
      window.clearTimeout(wrongPinTimerRef.current);
      wrongPinTimerRef.current = null;
    }
  };

  useEffect(() => {
    scrollToTopInstant();
  }, [mode]);

  useEffect(() => {
    return () => clearWrongPinTimer();
  }, []);

  const handlePinChange = async (rawValue: string) => {
    clearWrongPinTimer();
    const nextPin = sanitizeFourDigitPinInput(rawValue);
    setPinInput(nextPin);

    if (nextPin.length < 4) {
      setPinError(null);
      return;
    }

    if (!client.pinHash || !client.pinSalt) {
      onUnlocked();
      return;
    }

    setVerifying(true);
    try {
      const ok = await verifyClientPin(nextPin, client.pinHash, client.pinSalt);
      if (ok) {
        setPinInput('');
        setPinError(null);
        onUnlocked();
        return;
      }

      setPinError('PIN non corretto');
      wrongPinTimerRef.current = window.setTimeout(() => {
        setPinInput('');
        wrongPinTimerRef.current = null;
        pinInputRef.current?.focus();
      }, 450);
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyRecoveryCode = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    const normalized = normalizeClientCode(recoveryCode);
    setRecoveryCode(normalized);

    if (!isValidClientCode(normalized)) {
      setRecoveryError('Inserisci il tuo Codice Cliente nel formato KVC-XXXXXX.');
      return;
    }
    if (normalized !== normalizeClientCode(client.inviteCode)) {
      setRecoveryError(
        'Codice Cliente non corrispondente a questo profilo. Controlla i caratteri e riprova.'
      );
      return;
    }

    setNewPin('');
    setNewPinConfirm('');
    setNewPinError(null);
    setMode('recover_set_pin');
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingReset) return;
    setNewPinError(null);

    if (!isValidFourDigitPin(newPin)) {
      setNewPinError('Inserisci esattamente 4 cifre numeriche.');
      return;
    }
    if (newPin !== newPinConfirm) {
      setNewPinError('I due PIN non coincidono.');
      return;
    }

    setSavingReset(true);
    try {
      await onResetPinWithCode(newPin);
    } finally {
      setSavingReset(false);
    }
  };

  const handleDisablePin = async () => {
    if (savingReset) return;
    setSavingReset(true);
    try {
      await onResetPinWithCode(null);
    } finally {
      setSavingReset(false);
    }
  };

  const greetingName = client.firstName.trim() || 'Atleta';

  const isKvcProfile = client.isOperatorPersonalProfile !== true;

  return (
    <div
      className={`min-h-screen bg-[#F5F7FA] dark:bg-[#000000] text-slate-800 dark:text-white flex flex-col transition-colors duration-200 ${
        isKvcProfile ? 'kvo-page-shell' : ''
      }`}
    >
      {/* Fixed Top-Right Theme Toggle */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
        title={theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
        className="fixed top-4 right-4 z-40 h-10 w-10 rounded-xl bg-white/95 dark:bg-[#111113]/95 backdrop-blur-md border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-[#3A3A3D] flex items-center justify-center transition-colors cursor-pointer"
      >
        {theme === 'dark' ? (
          <Sun strokeWidth={1.75} className="w-[18px] h-[18px]" />
        ) : (
          <Moon strokeWidth={1.75} className="w-[18px] h-[18px]" />
        )}
      </button>

      {/* Minimal Top Bar */}
      <header className="w-full max-w-[460px] mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pr-16 flex items-center justify-between gap-2 min-h-[56px]">
        <button
          type="button"
          onClick={onLogout}
          aria-label="Esci da questo profilo"
          title="Esci"
          className="h-9 px-3 rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut strokeWidth={1.75} className="w-3.5 h-3.5" />
          <span>Esci</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-[440px] mx-auto px-4 sm:px-6 pt-2 pb-10 flex flex-col justify-center">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="text-slate-800 dark:text-white">
            <KinevalisWordmark className="text-[21px] sm:text-[24px]" />
          </div>
        </div>

        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
          {mode === 'unlock' && (
            <div className="p-5 sm:p-6 flex flex-col items-center text-center space-y-5">
              <div className="flex flex-col items-center gap-2.5">
                <ClientAvatar client={client} size="xl" />
                <div>
                  <h1 className="text-[18px] font-semibold tracking-tight text-slate-800 dark:text-white">
                    Bentornato, {greetingName}
                  </h1>
                  <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                    Inserisci il tuo PIN a 4 cifre per sbloccare l&apos;app
                  </p>
                </div>
              </div>

              <div className="w-full space-y-2">
                <label htmlFor="client-lock-pin" className="sr-only">
                  PIN a 4 cifre
                </label>
                <input
                  ref={pinInputRef}
                  id="client-lock-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  maxLength={4}
                  disabled={verifying}
                  value={pinInput}
                  onChange={(e) => void handlePinChange(e.target.value)}
                  placeholder="••••"
                  className={`w-full h-12 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border text-center text-2xl font-semibold tracking-[0.6em] tabular-nums text-slate-800 dark:text-white placeholder:tracking-[0.45em] placeholder:text-slate-400 focus:outline-none transition-colors ${
                    pinError
                      ? 'border-[#DC2626] dark:border-[#EF4444]'
                      : 'border-slate-200/90 dark:border-[#222225] focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800'
                  }`}
                />

                {pinError && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                  >
                    {pinError}
                  </p>
                )}
              </div>

              <div className="w-full pt-3 border-t border-slate-200/90 dark:border-[#222225]">
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryCode('');
                    setRecoveryError(null);
                    setMode('recover_code');
                  }}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-[#2563EB] dark:hover:text-[#3B82F6] transition-colors cursor-pointer"
                >
                  <KeyRound strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>PIN dimenticato? Sblocca con Codice Cliente</span>
                </button>
              </div>
            </div>
          )}

          {mode === 'recover_code' && (
            <form onSubmit={handleVerifyRecoveryCode} noValidate>
              <div className="px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
                <h1 className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  Sblocca con Codice Cliente
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryError(null);
                    setMode('unlock');
                  }}
                  className="h-8 px-2.5 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>Indietro</span>
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                  Inserisci il tuo Codice Cliente personale (<span className="tabular-nums font-medium text-slate-800 dark:text-white">KVC-XXXXXX</span>) per reimpostare o rimuovere il PIN a 4 cifre.
                </p>

                <div>
                  <label
                    htmlFor="client-recovery-code"
                    className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                  >
                    Codice Cliente
                  </label>
                  <input
                    id="client-recovery-code"
                    type="text"
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    maxLength={10}
                    value={recoveryCode}
                    onChange={(e) => {
                      setRecoveryCode(formatAccessCodeInput(e.target.value, 'KVC'));
                      setRecoveryError(null);
                    }}
                    placeholder="KVC-3P91R7"
                    className="w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-[15px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                  />
                </div>

                {recoveryError && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                  >
                    {recoveryError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full h-10 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Verifica codice</span>
                  <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {mode === 'recover_set_pin' && (
            <form onSubmit={handleSaveNewPin} noValidate>
              <div className="px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225]">
                <h1 className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  Reimposta o disattiva PIN
                </h1>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                  Codice verificato per {greetingName}
                </p>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="recover-new-pin"
                      className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                    >
                      Nuovo PIN
                    </label>
                    <input
                      id="recover-new-pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      maxLength={4}
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(sanitizeFourDigitPinInput(e.target.value));
                        setNewPinError(null);
                      }}
                      placeholder="••••"
                      className="w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white placeholder:tracking-[0.35em] placeholder:text-slate-400 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recover-new-pin-confirm"
                      className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                    >
                      Conferma PIN
                    </label>
                    <input
                      id="recover-new-pin-confirm"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      value={newPinConfirm}
                      onChange={(e) => {
                        setNewPinConfirm(sanitizeFourDigitPinInput(e.target.value));
                        setNewPinError(null);
                      }}
                      placeholder="••••"
                      className="w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white placeholder:tracking-[0.35em] placeholder:text-slate-400 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {newPinError && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                  >
                    {newPinError}
                  </p>
                )}

                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={savingReset}
                    className="w-full h-10 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>{savingReset ? 'Salvataggio...' : 'Salva nuovo PIN ed entra'}</span>
                    <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={savingReset}
                    onClick={() => void handleDisablePin()}
                    className="w-full h-10 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[13px] font-medium text-slate-800 dark:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ShieldOff strokeWidth={1.75} className="w-4 h-4 text-slate-600 dark:text-[#8E8E93]" />
                    <span>Disattiva PIN ed entra senza blocco</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
