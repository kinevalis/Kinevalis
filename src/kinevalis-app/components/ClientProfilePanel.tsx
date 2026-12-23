import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Link2, Plus, Save, Trash2 } from 'lucide-react';
import type {
  ClientProfile,
  FitCheckData,
  ProfileDefaults,
  Sex,
} from '../types/anthropometry';
import {
  getClientFullName,
  INITIAL_FIT_CHECK,
  MIN_PRIVATE_PASSWORD_LENGTH,
} from '../utils/storage';
import {
  calculateAgeFromBirthDate,
  isValidBirthDateIso,
  resolveClientAge,
} from '../utils/birthDate';
import { parseNumericInput } from '../utils/calculations';
import { FitCheckQuestions } from './FitCheckQuestions';
import { BirthDateSelector } from './ui/BirthDateSelector';
import { ClientAvatar } from './ui/ClientAvatar';
import { PrivatePasswordField } from './ui/PrivatePasswordField';
import {
  blockInvalidNumericKeyDown,
  exceedsNumericLimit,
  HEIGHT_MAX_ERROR,
  MAX_HEIGHT_CM,
  sanitizeClampedHeightChange,
} from '../utils/numericInput';
import {
  applyProperNameInputChange,
  finalizeProperName,
} from '../utils/properName';

interface ClientProfilePanelProps {
  client: ClientProfile;
  isPersonalProfile?: boolean;
  canDeleteClient: boolean;
  onClose: () => void;
  onSaveProfileInfo: (payload: {
    firstName: string;
    lastName: string;
    privatePassword?: string;
    birthDate?: string;
    defaults: ProfileDefaults;
  }) => void;
  onSaveFitCheckUpdate: (nextFitCheck: FitCheckData) => void;
  onDeleteFitCheckEntry: (entryId: string) => void;
  onDeleteClient: (clientId: string) => void;
}

function formatDateTimeItalian(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function summarizeFitCheck(fc: FitCheckData) {
  const trainingText =
    fc.structuredTraining === null
      ? '—'
      : fc.structuredTraining
      ? [fc.trainingType, fc.trainingIntensity].filter(Boolean).join(' · ') || 'SI'
      : 'NO';

  const weightText =
    fc.stableWeightLastYear === null
      ? '—'
      : fc.stableWeightLastYear
      ? 'Costante (±2-3 kg)'
      : fc.weightChangeDirection
      ? `Variato (${fc.weightChangeDirection})`
      : 'Non costante';

  return [
    {
      label: 'Lavoro pesante',
      value: fc.heavyPhysicalJob === null ? '—' : fc.heavyPhysicalJob ? 'SI' : 'NO',
    },
    {
      label: 'Tempo libero attivo',
      value: fc.activeLeisure === null ? '—' : fc.activeLeisure ? 'SI' : 'NO',
    },
    { label: 'Allenamento', value: trainingText },
    {
      label: 'Patologie / Farmaci',
      value:
        fc.weightAffectingConditionsOrMeds === null
          ? '—'
          : fc.weightAffectingConditionsOrMeds
          ? 'SI'
          : 'NO',
    },
    { label: 'Peso ultimo anno', value: weightText },
  ];
}

export function ClientProfilePanel({
  client,
  isPersonalProfile = false,
  canDeleteClient,
  onClose,
  onSaveProfileInfo,
  onSaveFitCheckUpdate,
  onDeleteFitCheckEntry,
  onDeleteClient,
}: ClientProfilePanelProps) {
  const fitCheckFormRef = useRef<HTMLFormElement | null>(null);
  const [firstName, setFirstName] = useState(client.firstName);
  const [lastName, setLastName] = useState(client.lastName);
  const [privatePassword, setPrivatePassword] = useState(client.privatePassword ?? '');
  const [birthDate, setBirthDate] = useState(client.birthDate ?? '');
  const [sex, setSex] = useState<Sex>(client.defaults.sex);
  const [heightCm, setHeightCm] = useState(client.defaults.heightCm);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const [fitCheckDraft, setFitCheckDraft] = useState<FitCheckData>(client.fitCheck);
  const [fitCheckSaved, setFitCheckSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null);

  const handleCopyInvite = async (target: 'code' | 'link') => {
    const value =
      target === 'code'
        ? client.inviteCode
        : `${window.location.origin}${window.location.pathname}?code=${encodeURIComponent(
            client.inviteCode
          )}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      window.setTimeout(() => {
        setCopiedTarget((prev) => (prev === target ? null : prev));
      }, 1800);
    } catch {
      // Fallback copy via temporary input if clipboard API unavailable
      const input = document.createElement('input');
      input.value = value;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedTarget(target);
      window.setTimeout(() => {
        setCopiedTarget((prev) => (prev === target ? null : prev));
      }, 1800);
    }
  };

  const resolvedLegacyAge = !client.birthDate ? resolveClientAge(client) : null;

  useEffect(() => {
    setFirstName(client.firstName);
    setLastName(client.lastName);
    setPrivatePassword(client.privatePassword ?? '');
    setBirthDate(client.birthDate ?? '');
    setSex(client.defaults.sex);
    setHeightCm(client.defaults.heightCm);
    setFitCheckDraft(client.fitCheck);
    setProfileError(null);
    setProfileSaved(false);
    setFitCheckSaved(false);
    setConfirmDelete(false);
    setConfirmDeleteEntryId(null);
  }, [client.id]);

  useEffect(() => {
    setFitCheckDraft(client.fitCheck);
  }, [client.fitCheck]);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedFirst = finalizeProperName(firstName);
    const cleanedLast = finalizeProperName(lastName);
    const cleanedPassword = privatePassword.trim();
    setFirstName(cleanedFirst);
    setLastName(cleanedLast);

    if (!cleanedFirst) {
      setProfileError('Inserisci almeno il Nome del cliente.');
      return;
    }
    if (cleanedPassword.length > 0 && cleanedPassword.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setProfileError('La password privata deve contenere almeno 4 caratteri.');
      return;
    }
    if (birthDate && !isValidBirthDateIso(birthDate)) {
      setProfileError(
        'Seleziona una data di nascita valida (1926–2026, non successiva alla data odierna).'
      );
      return;
    }
    if (heightCm.trim()) {
      const parsedHeight = parseNumericInput(heightCm);
      if (parsedHeight === null) {
        setProfileError('Inserisci un valore numerico valido per l’altezza (cm).');
        return;
      }
      if (parsedHeight > MAX_HEIGHT_CM) {
        setProfileError(HEIGHT_MAX_ERROR);
        return;
      }
    }

    const computedAge = birthDate ? calculateAgeFromBirthDate(birthDate) : null;
    const nextAgeStr =
      computedAge !== null ? String(computedAge) : client.defaults.age.trim();

    setProfileError(null);
    onSaveProfileInfo({
      firstName: cleanedFirst,
      lastName: cleanedLast,
      ...(cleanedPassword ? { privatePassword: cleanedPassword } : {}),
      birthDate: birthDate || undefined,
      defaults: {
        sex,
        age: nextAgeStr,
        heightCm: heightCm.trim(),
      },
    });
    setProfileSaved(true);
  };

  const handleFitCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveFitCheckUpdate({
      ...fitCheckDraft,
      updatedAt: new Date().toISOString(),
    });
    setFitCheckSaved(true);
  };

  return (
    <div className="space-y-4">
      {/* Top Bar with Back Action */}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center min-w-0 w-full">
          <button
            type="button"
            onClick={onClose}
            aria-label="Torna alle valutazioni"
            className="h-9 px-3 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-xs font-medium text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Indietro</span>
          </button>

          <div className="flex items-start sm:items-center gap-2.5 min-w-0 w-full sm:w-auto">
            <ClientAvatar client={client} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="text-lg sm:text-[22px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
                  {getClientFullName(client)}
                </h1>
                {isPersonalProfile && (
                  <span className="px-2 py-0.5 rounded-[6px] border border-[#2563EB]/30 dark:border-[#3B82F6]/35 bg-[#2563EB]/[0.07] dark:bg-[#3B82F6]/[0.12] text-[11px] font-semibold tracking-tight text-blue-700 dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                    Profilo Personale
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5 break-words">
                {isPersonalProfile
                  ? 'Profilo Personale Operatore · dati anagrafici, parametri base e Fit Check'
                  : 'Profilo cliente, parametri base e storico Fit Check'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Anagrafica + Editable Fit Check */}
        <div className="lg:col-span-7 space-y-4">
          {/* Card 1: Dati Anagrafici & Base */}
          <form
            onSubmit={handleProfileSubmit}
            noValidate
            className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF]">
                Dati anagrafici & base
              </h2>
              {profileSaved && (
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-[#10B981]">
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  Salvati
                </span>
              )}
            </div>

            <div className="p-4 space-y-4">
              {profileError && (
                <div className="rounded-lg border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3 py-2 text-[12px] font-medium text-red-700 dark:text-[#EF4444]">
                  {profileError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-first-name"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Nome
                  </label>
                  <input
                    id="prof-first-name"
                    type="text"
                    autoCapitalize="words"
                    autoCorrect="off"
                    value={firstName}
                    onChange={(e) =>
                      applyProperNameInputChange(e, (formatted) => {
                        setProfileSaved(false);
                        setProfileError(null);
                        setFirstName(formatted);
                      })
                    }
                    onBlur={() => setFirstName((prev) => finalizeProperName(prev))}
                    className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-[#FFFFFF] focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-last-name"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Cognome
                  </label>
                  <input
                    id="prof-last-name"
                    type="text"
                    autoCapitalize="words"
                    autoCorrect="off"
                    value={lastName}
                    onChange={(e) =>
                      applyProperNameInputChange(e, (formatted) => {
                        setProfileSaved(false);
                        setLastName(formatted);
                      })
                    }
                    onBlur={() => setLastName((prev) => finalizeProperName(prev))}
                    className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-[#FFFFFF] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <PrivatePasswordField
                id="prof-private-password"
                label="Password privata"
                value={privatePassword}
                onChange={(val) => {
                  setProfileSaved(false);
                  setProfileError(null);
                  setPrivatePassword(val);
                }}
                placeholder="Almeno 4 caratteri"
                statusBadge={client.privatePassword ? 'set' : 'unset'}
                helperText="Usata insieme a Nome e cognome per recuperare l'accesso se dimentichi il codice KVC/KVO."
                accent="blue"
              />

              <BirthDateSelector
                idPrefix="prof-birth"
                label="Data di nascita"
                value={birthDate}
                legacyAgeFallback={
                  resolvedLegacyAge !== null ? String(resolvedLegacyAge) : undefined
                }
                onChange={(next) => {
                  setProfileSaved(false);
                  setProfileError(null);
                  setBirthDate(next);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <span className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                    Sesso
                  </span>
                  <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileSaved(false);
                        setSex('M');
                      }}
                      className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                        sex === 'M'
                          ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                          : 'text-slate-600 dark:text-[#8E8E93]'
                      }`}
                    >
                      Uomo (M)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileSaved(false);
                        setSex('F');
                      }}
                      className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                        sex === 'F'
                          ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                          : 'text-slate-600 dark:text-[#8E8E93]'
                      }`}
                    >
                      Donna (F)
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="prof-height"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Altezza
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="prof-height"
                      type="number"
                      min={0}
                      max={MAX_HEIGHT_CM}
                      step="0.1"
                      inputMode="decimal"
                      autoComplete="off"
                      value={heightCm}
                      onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                      onChange={(e) => {
                        const nextVal = sanitizeClampedHeightChange(e);
                        setProfileSaved(false);
                        setHeightCm(nextVal);
                        setProfileError(null);
                      }}
                      aria-invalid={exceedsNumericLimit(heightCm, MAX_HEIGHT_CM)}
                      className={`w-full h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border px-3 pr-10 text-[14px] tabular-nums text-slate-800 dark:text-[#FFFFFF] focus:outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                        exceedsNumericLimit(heightCm, MAX_HEIGHT_CM)
                          ? 'border-[#DC2626] dark:border-[#EF4444] bg-white dark:bg-[#111113]'
                          : 'border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800'
                      }`}
                    />
                    <span className="pointer-events-none absolute right-2.5 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                      cm
                    </span>
                  </div>
                  {exceedsNumericLimit(heightCm, MAX_HEIGHT_CM) && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-red-700 dark:text-[#EF4444]"
                    >
                      {HEIGHT_MAX_ERROR}
                    </p>
                  )}
                </div>
              </div>

              {/* Client Invite Code & Smartphone Pairing Link */}
              <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] space-y-2">
                <div className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  {isPersonalProfile
                    ? 'Codice personale per collegamento Smartphone (opzionale)'
                    : 'Codice Cliente per collegamento Smartphone'}
                </div>
                <div className="rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                  <span className="text-[15px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white select-all">
                    {client.inviteCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('code')}
                      className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedTarget === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" strokeWidth={2} />
                      ) : (
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                      <span>{copiedTarget === 'code' ? 'Copiato' : 'Copia codice'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('link')}
                      className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-blue-700 dark:text-[#3B82F6] hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedTarget === 'link' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" strokeWidth={2} />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                      <span>
                        {copiedTarget === 'link' ? 'Link copiato' : 'Copia link accesso'}
                      </span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  {isPersonalProfile
                    ? 'Puoi utilizzare questo codice o link per aprire il tuo Profilo Personale anche dallo Smartphone in Vista Cliente.'
                    : 'Condividi codice o link con il cliente per accedere subito dal suo Smartphone. Al primo accesso potrà scegliere se impostare un PIN personale.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  className="h-10 px-4 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" strokeWidth={1.75} />
                  <span>Salva Dati Anagrafici</span>
                </button>

                {isPersonalProfile ? (
                  <span className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                    Profilo Personale protetto dall&apos;eliminazione
                  </span>
                ) : (
                  canDeleteClient &&
                  (confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDeleteClient(client.id)}
                        className="h-8 px-3 rounded-lg bg-[#DC2626] dark:bg-[#EF4444] text-white text-[12px] font-semibold cursor-pointer"
                      >
                        Conferma
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-8 px-2.5 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[12px] font-medium cursor-pointer"
                      >
                        Annulla
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-red-700 dark:text-[#EF4444] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Elimina cliente</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </form>

          {/* Card 2: Fit Check Modificabile */}
          <form
            ref={fitCheckFormRef}
            onSubmit={handleFitCheckSubmit}
            className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden scroll-mt-20"
          >
            <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[13px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF]">
                  Fit Check attuale
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  Modifica e salva per registrare una nuova revisione nello storico
                </p>
              </div>
              {fitCheckSaved && (
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-[#10B981] shrink-0">
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  Aggiornato
                </span>
              )}
            </div>

            <div className="p-4 space-y-4">
              <FitCheckQuestions
                data={fitCheckDraft}
                onChange={(next) => {
                  setFitCheckSaved(false);
                  setFitCheckDraft(next);
                }}
                idPrefix="prof-fc"
              />

              <button
                type="submit"
                className="w-full sm:w-auto h-10 px-4 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" strokeWidth={1.75} />
                <span>Salva Aggiornamento Fit Check</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Storico Fit Check (flat 1px-divided list) */}
        <aside className="lg:col-span-5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF]">
                Storico Fit Check
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                Evoluzione dello stile di vita
              </p>
            </div>
            <span className="text-[12px] font-medium tabular-nums text-slate-600 dark:text-[#8E8E93]">
              {client.fitCheckHistory.length}
            </span>
          </div>

          {client.fitCheckHistory.length === 0 ? (
            <div className="p-5 text-center space-y-3">
              <div className="text-[13px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
                Nessun Fit Check salvato
              </div>
              <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] leading-relaxed">
                Compila e salva le risposte dell’anamnesi per registrare il primo Fit Check.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFitCheckDraft({ ...INITIAL_FIT_CHECK });
                  setFitCheckSaved(false);
                  fitCheckFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-[#2563EB] dark:bg-[#3B82F6] text-white text-[12px] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Compila nuovo Fit Check</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
              {client.fitCheckHistory.map((entry, idx) => {
                const isConfirming = confirmDeleteEntryId === entry.id;

                return (
                  <div key={entry.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="tabular-nums font-semibold text-slate-800 dark:text-[#FFFFFF] truncate">
                          {formatDateTimeItalian(entry.savedAt)}
                        </span>
                        <span className="text-[11px] font-medium text-blue-700 dark:text-[#3B82F6] shrink-0">
                          {idx === 0 ? 'Attuale' : `Rev. #${client.fitCheckHistory.length - idx}`}
                        </span>
                      </div>

                      {!isConfirming && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEntryId(entry.id)}
                          aria-label={`Elimina Fit Check del ${formatDateTimeItalian(entry.savedAt)}`}
                          title="Elimina Fit Check"
                          className="h-7 w-7 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>

                    {isConfirming && (
                      <div
                        role="alert"
                        className="rounded-lg bg-[#F5F7FA] dark:bg-[#1C1C1E] p-2.5 flex items-center justify-between gap-2"
                      >
                        <span className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]">
                          Eliminare questo Fit Check?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEntryId(null)}
                            className="h-7 px-2.5 rounded-md bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[11px] font-medium text-slate-800 dark:text-[#FFFFFF] cursor-pointer"
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteFitCheckEntry(entry.id);
                              setConfirmDeleteEntryId(null);
                              setFitCheckSaved(false);
                            }}
                            className="h-7 px-2.5 rounded-md bg-[#DC2626] dark:bg-[#EF4444] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Elimina
                          </button>
                        </div>
                      </div>
                    )}

                    <dl className="divide-y divide-slate-200/80 dark:divide-[#222225]/70 text-[12px]">
                      {summarizeFitCheck(entry.data).map((row) => (
                        <div
                          key={row.label}
                          className="py-1.5 flex items-center justify-between gap-3"
                        >
                          <dt className="text-slate-600 dark:text-[#8E8E93]">{row.label}</dt>
                          <dd className="font-medium text-slate-800 dark:text-[#FFFFFF] text-right">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
