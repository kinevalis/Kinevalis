import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { FitCheckData, Sex } from '../types/anthropometry';
import { INITIAL_FIT_CHECK, MIN_PRIVATE_PASSWORD_LENGTH } from '../utils/storage';
import { calculateAgeFromBirthDate, isValidBirthDateIso } from '../utils/birthDate';
import { parseNumericInput } from '../utils/calculations';
import { FitCheckQuestions } from './FitCheckQuestions';
import { BirthDateSelector } from './ui/BirthDateSelector';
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

export interface OnboardingSubmission {
  firstName: string;
  lastName: string;
  privatePassword?: string;
  birthDate: string;
  sex: Sex;
  age: string;
  heightCm: string;
  fitCheck: FitCheckData;
}

interface OnboardingScreenProps {
  isFirstRun: boolean;
  onComplete: (payload: OnboardingSubmission) => void;
  onCancel?: () => void;
}

export function OnboardingScreen({
  isFirstRun,
  onComplete,
  onCancel,
}: OnboardingScreenProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [privatePassword, setPrivatePassword] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [sex, setSex] = useState<Sex>('M');
  const [heightCm, setHeightCm] = useState('');
  const [fitCheck, setFitCheck] = useState<FitCheckData>({ ...INITIAL_FIT_CHECK });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const answeredCount = [
    fitCheck.heavyPhysicalJob,
    fitCheck.activeLeisure,
    fitCheck.structuredTraining,
    fitCheck.weightAffectingConditionsOrMeds,
    fitCheck.stableWeightLastYear,
  ].filter((v) => v !== null).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedFirst = finalizeProperName(firstName);
    const cleanedLast = finalizeProperName(lastName);
    setFirstName(cleanedFirst);
    setLastName(cleanedLast);

    const cleanedPassword = privatePassword.trim();
    if (!cleanedFirst) {
      setErrorMsg('Inserisci il Nome del cliente o del profilo per iniziare.');
      return;
    }
    if (cleanedPassword.length > 0 && cleanedPassword.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setErrorMsg('La password privata deve contenere almeno 4 caratteri.');
      return;
    }
    if (!isValidBirthDateIso(birthDate)) {
      setErrorMsg(
        'Seleziona una data di nascita valida (giorno, mese e anno dal 1926 al 2026, non futura).'
      );
      return;
    }
    const computedAge = calculateAgeFromBirthDate(birthDate);
    if (computedAge === null) {
      setErrorMsg('Data di nascita non valida rispetto alla data odierna.');
      return;
    }
    const parsedHeight = parseNumericInput(heightCm);
    if (parsedHeight === null) {
      setErrorMsg('Inserisci l’altezza (cm) per i calcoli antropometrici e metabolici.');
      return;
    }
    if (parsedHeight > MAX_HEIGHT_CM) {
      setErrorMsg(HEIGHT_MAX_ERROR);
      return;
    }

    setErrorMsg(null);
    onComplete({
      firstName: cleanedFirst,
      lastName: cleanedLast,
      ...(cleanedPassword ? { privatePassword: cleanedPassword } : {}),
      birthDate,
      sex,
      age: String(computedAge),
      heightCm: heightCm.trim(),
      fitCheck: {
        ...fitCheck,
        updatedAt: new Date().toISOString(),
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-3xl mx-auto space-y-4 pb-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] sm:text-[24px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]">
            Configurazione iniziale & Fit Check
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[#6E6E73] dark:text-[#8E8E93] mt-1 leading-relaxed">
            {isFirstRun
              ? 'Imposta il primo profilo con anagrafica e anamnesi iniziale. Età e altezza si sincronizzano automaticamente in Valutazione e Nutrizione.'
              : 'Crea un nuovo profilo cliente completo di data di nascita, altezza e anamnesi motoria.'}
          </p>
        </div>

        {!isFirstRun && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Annulla creazione cliente"
            className="h-9 px-3 rounded-[10px] bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
            <span>Annulla</span>
          </button>
        )}
      </div>

      {/* Validation Error */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-4 py-3 text-[13px] font-medium text-[#DC2626] dark:text-[#EF4444]"
        >
          {errorMsg}
        </div>
      )}

      {/* Section 1: Dati del Profilo */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225]">
          <h2 className="text-[13px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]">
            Dati del profilo
          </h2>
          <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
            Anagrafica e parametri base per i calcoli antropometrici
          </p>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="onb-first-name"
                className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]"
              >
                Nome *
              </label>
              <input
                id="onb-first-name"
                type="text"
                autoFocus
                autoCapitalize="words"
                autoCorrect="off"
                value={firstName}
                onChange={(e) =>
                  applyProperNameInputChange(e, (formatted) => {
                    setErrorMsg(null);
                    setFirstName(formatted);
                  })
                }
                onBlur={() => setFirstName((prev) => finalizeProperName(prev))}
                placeholder="Es. Marco"
                className="h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#111113] px-3 text-[14px] text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="onb-last-name"
                className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]"
              >
                Cognome
              </label>
              <input
                id="onb-last-name"
                type="text"
                autoCapitalize="words"
                autoCorrect="off"
                value={lastName}
                onChange={(e) =>
                  applyProperNameInputChange(e, (formatted) => {
                    setLastName(formatted);
                  })
                }
                onBlur={() => setLastName((prev) => finalizeProperName(prev))}
                placeholder="Es. Rossi"
                className="h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#111113] px-3 text-[14px] text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
              />
            </div>
          </div>

          <PrivatePasswordField
            id="onb-private-password"
            label="Password privata (opzionale)"
            value={privatePassword}
            onChange={(val) => {
              setPrivatePassword(val);
              setErrorMsg(null);
            }}
            placeholder="Almeno 4 caratteri"
            helperText="Permette al cliente di recuperare l'accesso con Nome, Cognome e Password in caso di smarrimento del codice KVC."
            accent="blue"
          />

          <BirthDateSelector
            idPrefix="onb-birth"
            label="Data di nascita"
            required
            value={birthDate}
            onChange={(next) => {
              setErrorMsg(null);
              setBirthDate(next);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <span className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                Sesso *
              </span>
              <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E]">
                <button
                  type="button"
                  onClick={() => setSex('M')}
                  className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                    sex === 'M'
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                      : 'text-[#6E6E73] dark:text-[#8E8E93]'
                  }`}
                >
                  Uomo (M)
                </button>
                <button
                  type="button"
                  onClick={() => setSex('F')}
                  className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                    sex === 'F'
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#2563EB] dark:text-[#3B82F6] font-semibold'
                      : 'text-[#6E6E73] dark:text-[#8E8E93]'
                  }`}
                >
                  Donna (F)
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="onb-height"
                className="text-[12px] font-medium text-[#6E6E73] dark:text-[#8E8E93]"
              >
                Altezza *
              </label>
              <div className="relative flex items-center">
                <input
                  id="onb-height"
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
                    setHeightCm(nextVal);
                    setErrorMsg(null);
                  }}
                  placeholder="178"
                  aria-invalid={exceedsNumericLimit(heightCm, MAX_HEIGHT_CM)}
                  className={`w-full h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border px-3 pr-10 text-[14px] tabular-nums text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/55 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                    exceedsNumericLimit(heightCm, MAX_HEIGHT_CM)
                      ? 'border-[#DC2626] dark:border-[#EF4444] bg-white dark:bg-[#111113]'
                      : 'border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#111113]'
                  }`}
                />
                <span className="pointer-events-none absolute right-2.5 text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                  cm
                </span>
              </div>
              {exceedsNumericLimit(heightCm, MAX_HEIGHT_CM) && (
                <p
                  role="alert"
                  className="text-[11px] font-medium text-[#DC2626] dark:text-[#EF4444]"
                >
                  {HEIGHT_MAX_ERROR}
                </p>
              )}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#E5E5EA] dark:border-[#222225]">
            <p className="text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]">
              Al salvataggio verrà generato automaticamente un Codice Cliente univoco{' '}
              <span className="font-semibold text-[#111113] dark:text-white">
                KVC-XXXXXX
              </span>{' '}
              per l&apos;accesso da Smartphone (visibile nel Profilo Cliente).
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Fit Check (Anamnesi) */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]">
              Fit Check (Anamnesi)
            </h2>
            <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
              Aggiornabile in qualsiasi momento dal profilo cliente
            </p>
          </div>
          <span className="text-[12px] tabular-nums font-medium text-[#6E6E73] dark:text-[#8E8E93] shrink-0">
            {answeredCount}/5
          </span>
        </div>

        <div className="p-4">
          <FitCheckQuestions data={fitCheck} onChange={setFitCheck} idPrefix="onb-fc" />
        </div>
      </section>

      {/* Primary Action */}
      <button
        type="submit"
        className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <span>Completa e Inizia</span>
        <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
      </button>
    </form>
  );
}
