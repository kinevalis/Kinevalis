import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Copy,
  KeyRound,
  Link2,
  Lock,
  ShieldOff,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ClientProfile } from '../../types/anthropometry';
import {
  formatAccessCodeInput,
  isValidFourDigitPin,
  isValidOperatorCode,
  normalizeOperatorCode,
  sanitizeFourDigitPinInput,
  verifyClientPin,
} from '../../utils/authCodes';
import { compressAvatarImage } from '../../utils/avatarImage';
import {
  getClientFullName,
  getClientInitials,
  MIN_PRIVATE_PASSWORD_LENGTH,
} from '../../utils/storage';
import { PrivatePasswordField } from './PrivatePasswordField';

export type ClientAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<ClientAvatarSize, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-[11px]',
  lg: 'h-10 w-10 text-[13px]',
  xl: 'h-20 w-20 text-[24px]',
};

interface ClientAvatarProps {
  client: Pick<ClientProfile, 'firstName' | 'lastName' | 'avatarUrl'>;
  size?: ClientAvatarSize;
  selected?: boolean;
  showCameraBadge?: boolean;
  className?: string;
}

export function ClientAvatar({
  client,
  size = 'sm',
  selected = false,
  showCameraBadge = false,
  className = '',
}: ClientAvatarProps) {
  const [hasImageError, setHasImageError] = useState(false);

  useEffect(() => {
    setHasImageError(false);
  }, [client.avatarUrl]);

  const initials = getClientInitials(client);
  const showPhoto = Boolean(client.avatarUrl) && !hasImageError;

  const fallbackPalette = selected
    ? 'bg-slate-800 text-white border-slate-800 dark:bg-white dark:text-[#000000] dark:border-white'
    : 'bg-[#F5F7FA] text-slate-800 border-slate-200/90 dark:bg-[#1C1C1E] dark:text-white dark:border-[#2C2C2E]';

  const photoBorder = selected
    ? 'border-slate-800 dark:border-white'
    : 'border-slate-200/90 dark:border-[#2C2C2E]';

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <span
        aria-hidden="true"
        className={`rounded-full overflow-hidden border inline-flex items-center justify-center font-bold tracking-tight leading-none select-none shrink-0 ${
          SIZE_CLASSES[size]
        } ${showPhoto ? `bg-[#F5F7FA] dark:bg-[#1C1C1E] ${photoBorder}` : fallbackPalette}`}
      >
        {showPhoto ? (
          <img
            src={client.avatarUrl}
            alt=""
            onError={() => setHasImageError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          initials
        )}
      </span>

      {showCameraBadge && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] flex items-center justify-center text-slate-800 dark:text-white"
        >
          <Camera strokeWidth={2.2} className="w-2 h-2" />
        </span>
      )}
    </span>
  );
}

export type LinkOperatorResult =
  | { status: 'linked'; operatorName: string }
  | { status: 'error'; message: string };

interface ClientAvatarModalProps {
  open: boolean;
  client: ClientProfile;
  onClose: () => void;
  onUpdateAvatar: (nextAvatarUrl: string | undefined) => void;
  onUpdateClientPin: (newPin: string | null) => Promise<void>;
  onUpdateClientPassword: (newPassword: string) => Promise<void>;
  onLinkOperatorByCode?: (operatorCode: string) => Promise<LinkOperatorResult>;
}

type PinPanelMode = 'idle' | 'enable' | 'change' | 'disable';

export function ClientAvatarModal({
  open,
  client,
  onClose,
  onUpdateAvatar,
  onUpdateClientPin,
  onUpdateClientPassword,
  onLinkOperatorByCode,
}: ClientAvatarModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // PIN management state
  const [pinMode, setPinMode] = useState<PinPanelMode>('idle');
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [pinSaving, setPinSaving] = useState(false);

  // Private password management state
  const [privatePasswordInput, setPrivatePasswordInput] = useState(
    client.privatePassword ?? ''
  );
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Optional Operator link via KVO-XXXXXX
  const [opCodeInput, setOpCodeInput] = useState('');
  const [opLinking, setOpLinking] = useState(false);
  const [opLinkError, setOpLinkError] = useState<string | null>(null);
  const [opLinkSuccess, setOpLinkSuccess] = useState<string | null>(null);

  const hasActivePin = Boolean(client.pinHash && client.pinSalt);

  const resetPinForm = () => {
    setPinMode('idle');
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinError(null);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(client.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      const input = document.createElement('input');
      input.value = client.inviteCode;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  useEffect(() => {
    if (!open) {
      setErrorMessage(null);
      setIsProcessing(false);
      resetPinForm();
      setPinSuccess(null);
      setPasswordError(null);
      setPasswordSuccess(null);
      setPasswordSaving(false);
      setOpCodeInput('');
      setOpLinkError(null);
      setOpLinkSuccess(null);
      return;
    }

    setPrivatePasswordInput(client.privatePassword ?? '');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !isProcessing &&
        !pinSaving &&
        !passwordSaving &&
        !opLinking
      ) {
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
  }, [
    open,
    isProcessing,
    pinSaving,
    passwordSaving,
    opLinking,
    client.privatePassword,
    onClose,
  ]);

  if (!open || typeof document === 'undefined') return null;

  const hasPhoto = Boolean(client.avatarUrl);
  const fullName = getClientFullName(client);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setIsProcessing(true);
    try {
      const compressedDataUrl = await compressAvatarImage(file);
      onUpdateAvatar(compressedDataUrl);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Errore durante il caricamento della foto profilo.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemovePhoto = () => {
    setErrorMessage(null);
    onUpdateAvatar(undefined);
  };

  const handlePinFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinSaving) return;
    setPinError(null);
    setPinSuccess(null);

    if (pinMode === 'change' || pinMode === 'disable') {
      if (!client.pinHash || !client.pinSalt) {
        resetPinForm();
        return;
      }
      if (!isValidFourDigitPin(currentPinInput)) {
        setPinError('Inserisci il PIN attuale di 4 cifre.');
        return;
      }
      setPinSaving(true);
      try {
        const matches = await verifyClientPin(
          currentPinInput,
          client.pinHash,
          client.pinSalt
        );
        if (!matches) {
          setPinError('PIN attuale non corretto.');
          return;
        }

        if (pinMode === 'disable') {
          await onUpdateClientPin(null);
          resetPinForm();
          setPinSuccess('PIN disattivato: accesso diretto attivo.');
          return;
        }

        if (!isValidFourDigitPin(newPinInput)) {
          setPinError('Il nuovo PIN deve contenere esattamente 4 cifre numeriche.');
          return;
        }
        if (newPinInput !== confirmPinInput) {
          setPinError('I due nuovi PIN non coincidono.');
          return;
        }

        await onUpdateClientPin(newPinInput);
        resetPinForm();
        setPinSuccess('PIN aggiornato correttamente.');
      } finally {
        setPinSaving(false);
      }
      return;
    }

    if (pinMode === 'enable') {
      if (!isValidFourDigitPin(newPinInput)) {
        setPinError('Inserisci un PIN di esattamente 4 cifre numeriche.');
        return;
      }
      if (newPinInput !== confirmPinInput) {
        setPinError('I due PIN non coincidono.');
        return;
      }
      setPinSaving(true);
      try {
        await onUpdateClientPin(newPinInput);
        resetPinForm();
        setPinSuccess('PIN a 4 cifre attivato.');
      } finally {
        setPinSaving(false);
      }
    }
  };

  const handleLinkOperatorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLinkOperatorByCode || opLinking) return;
    setOpLinkError(null);
    setOpLinkSuccess(null);

    const normalized = normalizeOperatorCode(opCodeInput);
    setOpCodeInput(normalized);

    if (!isValidOperatorCode(normalized)) {
      setOpLinkError('Inserisci un Codice Operatore valido nel formato KVO-XXXXXX.');
      return;
    }

    setOpLinking(true);
    try {
      const res = await onLinkOperatorByCode(normalized);
      if (res.status === 'error') {
        setOpLinkError(res.message);
        return;
      }
      setOpCodeInput('');
      setOpLinkSuccess(`Collegato a ${res.operatorName}.`);
    } finally {
      setOpLinking(false);
    }
  };

  const handlePrivatePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordSaving) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    const clean = privatePasswordInput.trim();
    if (clean.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setPasswordError('Inserisci una password privata di almeno 4 caratteri.');
      return;
    }

    setPasswordSaving(true);
    try {
      await onUpdateClientPassword(clean);
      setPrivatePasswordInput(clean);
      setPasswordSuccess('Password privata salvata correttamente.');
    } finally {
      setPasswordSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-avatar-modal-title"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          !isProcessing &&
          !pinSaving &&
          !passwordSaving &&
          !opLinking
        ) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[380px] max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2 shrink-0">
          <h2
            id="client-avatar-modal-title"
            className="text-[14px] font-semibold tracking-tight text-slate-800 dark:text-white"
          >
            Il mio profilo
          </h2>
          <button
            type="button"
            disabled={isProcessing || pinSaving || opLinking}
            onClick={onClose}
            aria-label="Chiudi finestra profilo"
            className="h-8 w-8 -mr-1.5 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            <X strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {/* Avatar + Name + KVC-XXXXXX Code */}
          <div className="flex flex-col items-center text-center gap-3">
            <ClientAvatar client={client} size="xl" />
            <div className="space-y-1.5">
              <div className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white">
                {fullName}
              </div>
              {client.inviteCode && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E]">
                  <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                    Codice
                  </span>
                  <span className="text-[13px] font-semibold tracking-wider tabular-nums text-blue-700 dark:text-[#3B82F6] select-all">
                    {client.inviteCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    aria-label="Copia il tuo Codice Cliente"
                    title="Copia codice"
                    className="text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedCode ? (
                      <Check strokeWidth={2} className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" />
                    ) : (
                      <Copy strokeWidth={1.75} className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="w-full rounded-[10px] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3 py-2 text-[12px] font-medium text-red-700 dark:text-[#EF4444] text-left"
              >
                {errorMessage}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Seleziona immagine profilo"
            />

            <div className="w-full flex items-center gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-9 px-3 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>
                  {isProcessing
                    ? 'Elaborazione...'
                    : hasPhoto
                    ? 'Cambia foto'
                    : 'Carica foto'}
                </span>
              </button>

              {hasPhoto && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleRemovePhoto}
                  aria-label="Rimuovi foto profilo"
                  title="Rimuovi foto"
                  className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-red-700 dark:text-[#EF4444] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>Rimuovi</span>
                </button>
              )}
            </div>
          </div>

          {/* Client Private Password (for Name + Password recovery) */}
          <form
            onSubmit={handlePrivatePasswordSubmit}
            noValidate
            className="pt-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5"
          >
            <PrivatePasswordField
              id="avatar-private-password"
              label="Password privata"
              value={privatePasswordInput}
              onChange={(val) => {
                setPrivatePasswordInput(val);
                setPasswordError(null);
                setPasswordSuccess(null);
              }}
              placeholder="Almeno 4 caratteri"
              statusBadge={client.privatePassword ? 'set' : 'unset'}
              helperText="Serve insieme a Nome e cognome per recuperare il tuo codice KVC in caso di smarrimento."
              accent="blue"
              disabled={passwordSaving}
              hasError={Boolean(passwordError)}
            />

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

            <button
              type="submit"
              disabled={passwordSaving}
              className="w-full h-9 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {passwordSaving
                ? 'Salvataggio...'
                : client.privatePassword
                ? 'Aggiorna password privata'
                : 'Imposta password privata'}
            </button>
          </form>

          {/* Client Privacy PIN Controls (Enable / Change / Disable) */}
          <div className="pt-4 border-t border-slate-200/90 dark:border-[#222225] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock
                  strokeWidth={1.75}
                  className="w-4 h-4 text-slate-600 dark:text-[#8E8E93]"
                />
                <span className="text-[13px] font-semibold text-slate-800 dark:text-white">
                  PIN privacy (4 cifre)
                </span>
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  hasActivePin
                    ? 'text-emerald-800 dark:text-[#10B981]'
                    : 'text-slate-600 dark:text-[#8E8E93]'
                }`}
              >
                {hasActivePin ? 'Attivo' : 'Disattivato'}
              </span>
            </div>

            {pinSuccess && (
              <p
                role="status"
                className="text-[12px] font-medium text-emerald-800 dark:text-[#10B981]"
              >
                {pinSuccess}
              </p>
            )}

            {pinMode === 'idle' ? (
              hasActivePin ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPinSuccess(null);
                      setPinError(null);
                      setPinMode('change');
                    }}
                    className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <KeyRound strokeWidth={1.75} className="w-3.5 h-3.5" />
                    <span>Cambia PIN</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPinSuccess(null);
                      setPinError(null);
                      setPinMode('disable');
                    }}
                    className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-red-700 dark:text-[#EF4444] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ShieldOff strokeWidth={1.75} className="w-3.5 h-3.5" />
                    <span>Disattiva PIN</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPinSuccess(null);
                    setPinError(null);
                    setPinMode('enable');
                  }}
                  className="w-full h-9 px-3 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-semibold text-blue-700 dark:text-[#3B82F6] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Lock strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>Attiva PIN a 4 cifre</span>
                </button>
              )
            ) : (
              <form onSubmit={handlePinFormSubmit} noValidate className="space-y-2.5">
                {(pinMode === 'change' || pinMode === 'disable') && (
                  <div>
                    <label
                      htmlFor="avatar-current-pin"
                      className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                    >
                      PIN attuale (4 cifre)
                    </label>
                    <input
                      id="avatar-current-pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      maxLength={4}
                      value={currentPinInput}
                      onChange={(e) => {
                        setCurrentPinInput(sanitizeFourDigitPinInput(e.target.value));
                        setPinError(null);
                      }}
                      placeholder="••••"
                      className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white focus:outline-none transition-colors"
                    />
                  </div>
                )}

                {(pinMode === 'enable' || pinMode === 'change') && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="avatar-new-pin"
                        className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                      >
                        Nuovo PIN
                      </label>
                      <input
                        id="avatar-new-pin"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        autoFocus={pinMode === 'enable'}
                        maxLength={4}
                        value={newPinInput}
                        onChange={(e) => {
                          setNewPinInput(sanitizeFourDigitPinInput(e.target.value));
                          setPinError(null);
                        }}
                        placeholder="••••"
                        className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="avatar-confirm-pin"
                        className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                      >
                        Conferma PIN
                      </label>
                      <input
                        id="avatar-confirm-pin"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={4}
                        value={confirmPinInput}
                        onChange={(e) => {
                          setConfirmPinInput(sanitizeFourDigitPinInput(e.target.value));
                          setPinError(null);
                        }}
                        placeholder="••••"
                        className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                {pinError && (
                  <p
                    role="alert"
                    className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                  >
                    {pinError}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={pinSaving}
                    onClick={resetPinForm}
                    className="h-9 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-800 dark:text-white cursor-pointer"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    disabled={pinSaving}
                    className={`h-9 rounded-[10px] text-[12px] font-semibold text-white cursor-pointer disabled:opacity-60 ${
                      pinMode === 'disable'
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#EF4444]'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6]'
                    }`}
                  >
                    {pinSaving
                      ? 'Salvataggio...'
                      : pinMode === 'disable'
                      ? 'Disattiva PIN'
                      : 'Salva PIN'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Optional Operator Linking via KVO-XXXXXX (shown if client is not yet linked to an Operator) */}
          {!client.operatorId && onLinkOperatorByCode && (
            <form
              onSubmit={handleLinkOperatorSubmit}
              noValidate
              className="pt-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2"
            >
              <label
                htmlFor="avatar-link-operator"
                className="block text-[12px] font-semibold text-slate-800 dark:text-white"
              >
                Collega a un Operatore
              </label>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                Inserisci il codice <span className="tabular-nums font-medium">KVO-XXXXXX</span> del tuo professionista per sincronizzare le schede.
              </p>
              <div className="flex items-center gap-2">
                <input
                  id="avatar-link-operator"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  maxLength={10}
                  value={opCodeInput}
                  onChange={(e) => {
                    setOpCodeInput(formatAccessCodeInput(e.target.value, 'KVO'));
                    setOpLinkError(null);
                    setOpLinkSuccess(null);
                  }}
                  placeholder="KVO-8X49M2"
                  className="flex-1 min-w-0 h-9 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-[13px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={opLinking}
                  className="h-9 px-3 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Link2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>{opLinking ? '...' : 'Collega'}</span>
                </button>
              </div>
              {opLinkError && (
                <p
                  role="alert"
                  className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                >
                  {opLinkError}
                </p>
              )}
              {opLinkSuccess && (
                <p
                  role="status"
                  className="text-[12px] font-medium text-emerald-800 dark:text-[#10B981]"
                >
                  {opLinkSuccess}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
