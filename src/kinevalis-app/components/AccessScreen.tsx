import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Camera,
  Check,
  Copy,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  ClientProfile,
  OperatorProfile,
  SavedDeviceAccess,
  Sex,
  ThemeMode,
} from '../types/anthropometry';
import {
  formatAccessCodeInput,
  isValidClientCode,
  isValidFourDigitPin,
  isValidOperatorCode,
  isValidOperatorPin,
  normalizeClientCode,
  normalizeOperatorCode,
  sanitizeFourDigitPinInput,
} from '../utils/authCodes';
import { compressAvatarImage } from '../utils/avatarImage';
import { calculateAgeFromBirthDate, isValidBirthDateIso } from '../utils/birthDate';
import { parseNumericInput } from '../utils/calculations';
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
import { scrollToTopInstant } from '../utils/scroll';
import { MIN_PRIVATE_PASSWORD_LENGTH } from '../utils/storage';
import { BirthDateSelector } from './ui/BirthDateSelector';
import { ClientAvatar } from './ui/ClientAvatar';
import { KinevalisWordmark } from './ui/KinevalisLogo';
import { OperatorPinField } from './ui/OperatorPinField';
import { PrivatePasswordField } from './ui/PrivatePasswordField';

export interface OperatorRegistrationPayload {
  firstName: string;
  lastName: string;
  privatePassword: string;
  pin: string;
  qualification?: string;
}

export type OperatorAuthResult =
  | { status: 'ok'; operator: OperatorProfile; migratedClientsCount?: number }
  | { status: 'needs_pin_setup'; operator: OperatorProfile }
  | { status: 'error'; message: string };

export interface ClientSelfRegistrationPayload {
  firstName: string;
  lastName: string;
  privatePassword: string;
  avatarUrl?: string;
  birthDate: string;
  sex: Sex;
  age: string;
  heightCm: string;
  operatorCode?: string;
}

export type ClientCodeAuthResult =
  | { status: 'entered' }
  | { status: 'prompt_pin'; client: ClientProfile }
  | { status: 'error'; message: string };

export type ClientRegistrationResult =
  | { status: 'created'; client: ClientProfile; linkedOperatorName?: string }
  | { status: 'error'; message: string };

export type NamePasswordAuthResult =
  | { status: 'ok'; code: string; role: 'operator' | 'client' }
  | { status: 'error'; message: string };

interface AccessScreenProps {
  theme: ThemeMode;
  initialClientCode?: string;
  savedDeviceAccess: SavedDeviceAccess | null;
  onReturnToSite?: () => void;
  onToggleTheme: () => void;
  onForgetSavedAccess: () => void;
  onOperatorLoginByCode: (
    operatorCode: string,
    pin: string
  ) => Promise<OperatorAuthResult>;
  onOperatorSetupLegacyPin: (
    operator: OperatorProfile,
    pin: string
  ) => Promise<OperatorAuthResult>;
  onOperatorRegister: (
    payload: OperatorRegistrationPayload
  ) => Promise<OperatorAuthResult>;
  onEnterOperatorHome: (operator: OperatorProfile) => void;
  onClientLoginByCode: (clientCode: string) => Promise<ClientCodeAuthResult>;
  onClientSelfRegister: (
    payload: ClientSelfRegistrationPayload
  ) => Promise<ClientRegistrationResult>;
  onClientCompletePinChoice: (
    client: ClientProfile,
    pin: string | null
  ) => Promise<void>;
  onLoginByNameAndPassword: (
    fullName: string,
    privatePassword: string
  ) => Promise<NamePasswordAuthResult>;
}

type AccessView =
  | 'gateway'
  | 'password_recovery'
  | 'operator_register'
  | 'operator_created'
  | 'operator_pin_setup'
  | 'client_register'
  | 'client_created'
  | 'client_pin_choice';

async function copyTextSafe(value: string): Promise<boolean> {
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

export function AccessScreen({
  theme,
  initialClientCode,
  savedDeviceAccess,
  onReturnToSite,
  onToggleTheme,
  onForgetSavedAccess,
  onOperatorLoginByCode,
  onOperatorSetupLegacyPin,
  onOperatorRegister,
  onEnterOperatorHome,
  onClientLoginByCode,
  onClientSelfRegister,
  onClientCompletePinChoice,
  onLoginByNameAndPassword,
}: AccessScreenProps) {
  const [view, setView] = useState<AccessView>('gateway');

  // Quick-access saved profile login
  const [quickOperatorPin, setQuickOperatorPin] = useState('');
  const [quickLoginLoading, setQuickLoginLoading] = useState(false);
  const [quickLoginError, setQuickLoginError] = useState<string | null>(null);

  // Alternative Name + Private Password recovery login
  const [recoveryFullName, setRecoveryFullName] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  // Gateway: Operator KVO-XXXXXX + PIN login
  const [operatorCodeInput, setOperatorCodeInput] = useState('');
  const [operatorPinInput, setOperatorPinInput] = useState('');
  const [operatorLoginLoading, setOperatorLoginLoading] = useState(false);
  const [operatorLoginError, setOperatorLoginError] = useState<string | null>(null);

  // Backward compatibility: legacy Operator without PIN setup step
  const [pendingLegacyOperator, setPendingLegacyOperator] =
    useState<OperatorProfile | null>(null);
  const [legacyPin, setLegacyPin] = useState('');
  const [legacyPinConfirm, setLegacyPinConfirm] = useState('');
  const [legacyPinError, setLegacyPinError] = useState<string | null>(null);
  const [legacyPinSaving, setLegacyPinSaving] = useState(false);

  // Operator registration
  const [opFirstName, setOpFirstName] = useState('');
  const [opLastName, setOpLastName] = useState('');
  const [opPrivatePassword, setOpPrivatePassword] = useState('');
  const [opPin, setOpPin] = useState('');
  const [opQualification, setOpQualification] = useState('');
  const [opRegLoading, setOpRegLoading] = useState(false);
  const [opRegError, setOpRegError] = useState<string | null>(null);
  const [createdOperator, setCreatedOperator] = useState<OperatorProfile | null>(null);
  const [migratedLocalClientsCount, setMigratedLocalClientsCount] = useState(0);
  const [copiedOpCode, setCopiedOpCode] = useState(false);

  // Gateway: Client KVC-XXXXXX login
  const [clientCodeInput, setClientCodeInput] = useState(() =>
    initialClientCode ? normalizeClientCode(initialClientCode) : ''
  );
  const [clientLoginLoading, setClientLoginLoading] = useState(false);
  const [clientLoginError, setClientLoginError] = useState<string | null>(null);

  // Client self-registration
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regPrivatePassword, setRegPrivatePassword] = useState('');
  const [regAvatarUrl, setRegAvatarUrl] = useState<string | undefined>(undefined);
  const [regAvatarProcessing, setRegAvatarProcessing] = useState(false);
  const [regAvatarError, setRegAvatarError] = useState<string | null>(null);
  const regAvatarInputRef = useRef<HTMLInputElement>(null);
  const [regBirthDate, setRegBirthDate] = useState('');
  const [regSex, setRegSex] = useState<Sex>('M');
  const [regHeightCm, setRegHeightCm] = useState('');
  const [regOperatorCode, setRegOperatorCode] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Newly created or logged-in client pending optional PIN choice
  const [pendingClient, setPendingClient] = useState<ClientProfile | null>(null);
  const [linkedOperatorName, setLinkedOperatorName] = useState<string | undefined>(
    undefined
  );
  const [copiedClientCode, setCopiedClientCode] = useState(false);

  // Post-login optional 4-digit PIN choice
  const [showPinInputs, setShowPinInputs] = useState(false);
  const [choicePin, setChoicePin] = useState('');
  const [choicePinConfirm, setChoicePinConfirm] = useState('');
  const [choicePinError, setChoicePinError] = useState<string | null>(null);
  const [choicePinSaving, setChoicePinSaving] = useState(false);

  useEffect(() => {
    scrollToTopInstant();
  }, [view]);

  useEffect(() => {
    if (initialClientCode) {
      setClientCodeInput(normalizeClientCode(initialClientCode));
    }
  }, [initialClientCode]);

  // ---------------------------------------------------------------------------
  // Quick-Access & Name + Password Recovery Handlers
  // ---------------------------------------------------------------------------

  const openLegacyOperatorPinSetup = (operator: OperatorProfile) => {
    setPendingLegacyOperator(operator);
    setLegacyPin('');
    setLegacyPinConfirm('');
    setLegacyPinError(null);
    setLegacyPinSaving(false);
    setView('operator_pin_setup');
  };

  const handleQuickSavedLogin = async () => {
    if (!savedDeviceAccess || quickLoginLoading) return;
    setQuickLoginError(null);
    setQuickLoginLoading(true);
    try {
      if (savedDeviceAccess.role === 'operator') {
        const result = await onOperatorLoginByCode(
          savedDeviceAccess.code,
          quickOperatorPin
        );
        if (result.status === 'needs_pin_setup') {
          openLegacyOperatorPinSetup(result.operator);
        } else if (result.status === 'error') {
          setQuickLoginError(result.message);
        }
      } else {
        const result = await onClientLoginByCode(savedDeviceAccess.code);
        if (result.status === 'error') {
          setQuickLoginError(result.message);
        } else if (result.status === 'prompt_pin') {
          setPendingClient(result.client);
          setShowPinInputs(false);
          setChoicePin('');
          setChoicePinConfirm('');
          setChoicePinError(null);
          setView('client_pin_choice');
        }
      }
    } finally {
      setQuickLoginLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recoveryLoading) return;
    setRecoveryError(null);

    const cleanedFullName = finalizeProperName(recoveryFullName);
    const cleanedPassword = recoveryPassword.trim();
    setRecoveryFullName(cleanedFullName);

    if (!cleanedFullName) {
      setRecoveryError('Inserisci Nome e cognome.');
      return;
    }
    if (cleanedPassword.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setRecoveryError('Nome e cognome o password privata non corretti');
      return;
    }

    setRecoveryLoading(true);
    try {
      const result = await onLoginByNameAndPassword(cleanedFullName, cleanedPassword);
      if (result.status === 'error') {
        setRecoveryError(result.message);
      }
    } finally {
      setRecoveryLoading(false);
    }
  };

  const openPasswordRecovery = () => {
    setRecoveryFullName('');
    setRecoveryPassword('');
    setRecoveryError(null);
    setView('password_recovery');
  };

  // ---------------------------------------------------------------------------
  // Operator Handlers
  // ---------------------------------------------------------------------------

  const handleOperatorCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (operatorLoginLoading) return;
    setOperatorLoginError(null);

    const normalized = normalizeOperatorCode(operatorCodeInput);
    setOperatorCodeInput(normalized);

    if (!isValidOperatorCode(normalized)) {
      setOperatorLoginError(
        'Inserisci un Codice Operatore valido nel formato KVO-XXXXXX.'
      );
      return;
    }

    setOperatorLoginLoading(true);
    try {
      const result = await onOperatorLoginByCode(normalized, operatorPinInput);
      if (result.status === 'needs_pin_setup') {
        openLegacyOperatorPinSetup(result.operator);
      } else if (result.status === 'error') {
        setOperatorLoginError(result.message);
      }
    } finally {
      setOperatorLoginLoading(false);
    }
  };

  const handleLegacyOperatorPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingLegacyOperator || legacyPinSaving) return;
    setLegacyPinError(null);

    if (!isValidOperatorPin(legacyPin)) {
      setLegacyPinError('Inserisci un PIN numerico da 4 a 8 cifre.');
      return;
    }
    if (legacyPin !== legacyPinConfirm) {
      setLegacyPinError('I due PIN non coincidono.');
      return;
    }

    setLegacyPinSaving(true);
    try {
      const result = await onOperatorSetupLegacyPin(
        pendingLegacyOperator,
        legacyPin
      );
      if (result.status === 'error') {
        setLegacyPinError(result.message);
      }
    } finally {
      setLegacyPinSaving(false);
    }
  };

  const handleOperatorRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (opRegLoading) return;
    setOpRegError(null);

    const cleanedFirst = finalizeProperName(opFirstName);
    const cleanedLast = finalizeProperName(opLastName);
    const cleanedPassword = opPrivatePassword.trim();
    const cleanedQualification = opQualification.trim();
    setOpFirstName(cleanedFirst);
    setOpLastName(cleanedLast);

    if (!cleanedFirst) {
      setOpRegError('Inserisci il tuo Nome.');
      return;
    }
    if (!cleanedLast) {
      setOpRegError('Inserisci il tuo Cognome.');
      return;
    }
    if (!isValidOperatorPin(opPin)) {
      setOpRegError(
        'Inserisci un PIN Operatore numerico tra 4 e 8 cifre (solo numeri 0–9).'
      );
      return;
    }
    if (cleanedPassword.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setOpRegError('Inserisci una password privata di almeno 4 caratteri.');
      return;
    }

    setOpRegLoading(true);
    try {
      const result = await onOperatorRegister({
        firstName: cleanedFirst,
        lastName: cleanedLast,
        privatePassword: cleanedPassword,
        pin: opPin,
        ...(cleanedQualification ? { qualification: cleanedQualification } : {}),
      });
      if (result.status === 'error') {
        setOpRegError(result.message);
        return;
      }
      if (result.status === 'ok') {
        setCreatedOperator(result.operator);
        setMigratedLocalClientsCount(result.migratedClientsCount ?? 0);
        setCopiedOpCode(false);
        setView('operator_created');
      }
    } finally {
      setOpRegLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Client Handlers
  // ---------------------------------------------------------------------------

  const handleClientCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientLoginLoading) return;
    setClientLoginError(null);

    const normalized = normalizeClientCode(clientCodeInput);
    setClientCodeInput(normalized);

    if (!isValidClientCode(normalized)) {
      setClientLoginError(
        'Inserisci un Codice Cliente valido nel formato KVC-XXXXXX.'
      );
      return;
    }

    setClientLoginLoading(true);
    try {
      const result = await onClientLoginByCode(normalized);
      if (result.status === 'error') {
        setClientLoginError(result.message);
        return;
      }
      if (result.status === 'prompt_pin') {
        setPendingClient(result.client);
        setShowPinInputs(false);
        setChoicePin('');
        setChoicePinConfirm('');
        setChoicePinError(null);
        setView('client_pin_choice');
      }
    } finally {
      setClientLoginLoading(false);
    }
  };

  const handleClientRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regSubmitting) return;
    setRegError(null);

    const cleanedFirst = finalizeProperName(regFirstName);
    const cleanedLast = finalizeProperName(regLastName);
    const cleanedPassword = regPrivatePassword.trim();
    const normalizedOpCode = regOperatorCode.trim()
      ? normalizeOperatorCode(regOperatorCode)
      : '';
    setRegFirstName(cleanedFirst);
    setRegLastName(cleanedLast);
    if (normalizedOpCode) setRegOperatorCode(normalizedOpCode);

    if (!cleanedFirst) {
      setRegError('Inserisci il tuo Nome.');
      return;
    }
    if (!cleanedLast) {
      setRegError('Inserisci il tuo Cognome.');
      return;
    }
    if (cleanedPassword.length < MIN_PRIVATE_PASSWORD_LENGTH) {
      setRegError('Inserisci una password privata di almeno 4 caratteri.');
      return;
    }
    if (!isValidBirthDateIso(regBirthDate)) {
      setRegError(
        'Seleziona una data di nascita valida (giorno, mese e anno dal 1926 al 2026, non futura).'
      );
      return;
    }
    const computedAge = calculateAgeFromBirthDate(regBirthDate);
    if (computedAge === null) {
      setRegError('Data di nascita non valida rispetto alla data odierna.');
      return;
    }
    const parsedRegHeight = parseNumericInput(regHeightCm);
    if (parsedRegHeight === null) {
      setRegError('Inserisci la tua altezza in cm.');
      return;
    }
    if (parsedRegHeight > MAX_HEIGHT_CM) {
      setRegError(HEIGHT_MAX_ERROR);
      return;
    }
    if (normalizedOpCode && !isValidOperatorCode(normalizedOpCode)) {
      setRegError(
        'Il Codice Operatore opzionale deve avere il formato KVO-XXXXXX (oppure lascialo vuoto).'
      );
      return;
    }

    setRegSubmitting(true);
    try {
      const result = await onClientSelfRegister({
        firstName: cleanedFirst,
        lastName: cleanedLast,
        privatePassword: cleanedPassword,
        ...(regAvatarUrl ? { avatarUrl: regAvatarUrl } : {}),
        birthDate: regBirthDate,
        sex: regSex,
        age: String(computedAge),
        heightCm: regHeightCm.trim(),
        ...(normalizedOpCode ? { operatorCode: normalizedOpCode } : {}),
      });

      if (result.status === 'error') {
        setRegError(result.message);
        return;
      }

      setPendingClient(result.client);
      setLinkedOperatorName(result.linkedOperatorName);
      setCopiedClientCode(false);
      setView('client_created');
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleRegAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRegAvatarError(null);
    setRegAvatarProcessing(true);
    try {
      const compressed = await compressAvatarImage(file);
      setRegAvatarUrl(compressed);
    } catch (err) {
      setRegAvatarError(
        err instanceof Error
          ? err.message
          : 'Impossibile caricare la foto selezionata.'
      );
    } finally {
      setRegAvatarProcessing(false);
    }
  };

  const handleSaveOptionalPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingClient || choicePinSaving) return;
    setChoicePinError(null);

    if (!isValidFourDigitPin(choicePin)) {
      setChoicePinError('Inserisci esattamente 4 cifre numeriche.');
      return;
    }
    if (choicePin !== choicePinConfirm) {
      setChoicePinError('I due PIN non coincidono.');
      return;
    }

    setChoicePinSaving(true);
    try {
      await onClientCompletePinChoice(pendingClient, choicePin);
    } finally {
      setChoicePinSaving(false);
    }
  };

  const handleSkipOptionalPin = async () => {
    if (!pendingClient || choicePinSaving) return;
    setChoicePinSaving(true);
    try {
      await onClientCompletePinChoice(pendingClient, null);
    } finally {
      setChoicePinSaving(false);
    }
  };

  const openOperatorRegistration = () => {
    setOpFirstName('');
    setOpLastName('');
    setOpPrivatePassword('');
    setOpPin('');
    setOpQualification('');
    setOpRegError(null);
    setView('operator_register');
  };

  const openClientRegistration = () => {
    setRegFirstName('');
    setRegLastName('');
    setRegPrivatePassword('');
    setRegAvatarUrl(undefined);
    setRegAvatarError(null);
    setRegAvatarProcessing(false);
    setRegBirthDate('');
    setRegSex('M');
    setRegHeightCm('');
    setRegOperatorCode('');
    setRegError(null);
    setView('client_register');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#000000] text-slate-800 dark:text-white flex flex-col transition-colors duration-200">
      {/* Fixed Top-Right Theme Toggle (always reachable across Gateway, Registration & Recovery) */}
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

      {/* Minimal Top Bar with Return-to-Site */}
      <header className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-5 pr-16 flex items-center justify-between gap-2 min-h-[56px]">
        {onReturnToSite ? (
          <button
            type="button"
            onClick={onReturnToSite}
            className="h-10 px-3.5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-[12px] sm:text-[13px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-[#3A3A3D] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft strokeWidth={1.75} className="w-4 h-4 shrink-0" />
            <span>Sito ufficiale</span>
          </button>
        ) : (
          <div />
        )}
      </header>

      {/* Main Centered Content */}
      <main className="flex-1 w-full max-w-[780px] mx-auto px-4 sm:px-6 pt-2 pb-10 sm:py-8 flex flex-col justify-center">
        {/* Centered KINEVALIS Wordmark */}
        <div className="flex flex-col items-center text-center mb-5 sm:mb-7">
          <div className="text-slate-800 dark:text-white">
            <KinevalisWordmark className="text-[21px] sm:text-[25px]" />
          </div>
          {view === 'password_recovery' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Recupera l&apos;accesso con Nome, Cognome e Password privata
            </p>
          )}
          {view === 'operator_register' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Crea il tuo profilo Operatore personale
            </p>
          )}
          {view === 'operator_created' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Profilo Operatore creato
            </p>
          )}
          {view === 'operator_pin_setup' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Protezione accesso Area Operatore
            </p>
          )}
          {view === 'client_register' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Crea il tuo profilo Cliente
            </p>
          )}
          {view === 'client_created' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Profilo Cliente creato
            </p>
          )}
          {view === 'client_pin_choice' && (
            <p className="mt-1.5 text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Impostazione privacy del dispositivo
            </p>
          )}
        </div>

        {/* ===================================================================== */}
        {/* VIEW 1: GATEWAY (Quick Saved Access + Operator KVO + Client KVC)      */}
        {/* ===================================================================== */}
        {view === 'gateway' && (
          <div className="space-y-4">
            {/* Highlighted Quick-Access Card for Saved Device Code */}
            {savedDeviceAccess && (
              <section className="rounded-xl bg-white dark:bg-[#111113] border border-blue-300/90 dark:border-[#3B82F6]/40 shadow-sm dark:shadow-none overflow-hidden">
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-7 w-7 rounded-[8px] bg-blue-100/80 dark:bg-[#3B82F6]/15 text-blue-800 dark:text-[#3B82F6] flex items-center justify-center shrink-0">
                        {savedDeviceAccess.role === 'operator' ? (
                          <Briefcase strokeWidth={1.75} className="w-3.5 h-3.5" />
                        ) : (
                          <User strokeWidth={1.75} className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-[#60A5FA]">
                          Accesso rapido salvato
                        </div>
                        <div className="text-[13px] font-medium text-slate-600 dark:text-[#8E8E93] truncate">
                          {savedDeviceAccess.role === 'operator'
                            ? 'Profilo Operatore su questo dispositivo'
                            : 'Profilo Cliente su questo dispositivo'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={quickLoginLoading}
                      onClick={() => {
                        setQuickLoginError(null);
                        onForgetSavedAccess();
                      }}
                      aria-label="Dimentica codice salvato su questo dispositivo"
                      title="Dimentica codice salvato"
                      className="h-8 px-2.5 rounded-[8px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <X strokeWidth={1.75} className="w-3.5 h-3.5" />
                      <span>Dimentica</span>
                    </button>
                  </div>

                  {savedDeviceAccess.role === 'operator' ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleQuickSavedLogin();
                      }}
                      noValidate
                      className="space-y-2.5"
                    >
                      <OperatorPinField
                        id="quick-operator-pin"
                        label="PIN Operatore (4–8 cifre)"
                        value={quickOperatorPin}
                        onChange={(val) => {
                          setQuickOperatorPin(val);
                          setQuickLoginError(null);
                        }}
                        placeholder="Inserisci il tuo PIN per accedere"
                        disabled={quickLoginLoading}
                        hasError={Boolean(quickLoginError)}
                      />

                      {quickLoginError && (
                        <p
                          role="alert"
                          className="text-[12px] font-medium leading-snug text-red-700 dark:text-[#EF4444]"
                        >
                          {quickLoginError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={quickLoginLoading}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-2 text-center transition-colors cursor-pointer disabled:opacity-60 bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000]"
                      >
                        <span className="break-words">
                          {quickLoginLoading
                            ? 'Verifica PIN...'
                            : `Continua come ${savedDeviceAccess.fullName} (${savedDeviceAccess.code})`}
                        </span>
                        <ArrowRight strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                      </button>
                    </form>
                  ) : (
                    <>
                      {quickLoginError && (
                        <p
                          role="alert"
                          className="text-[12px] font-medium leading-snug text-red-700 dark:text-[#EF4444]"
                        >
                          {quickLoginError}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={quickLoginLoading}
                        onClick={() => void handleQuickSavedLogin()}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-2 text-center transition-colors cursor-pointer disabled:opacity-60 bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white"
                      >
                        <span className="break-words">
                          {quickLoginLoading
                            ? 'Accesso in corso...'
                            : `Continua come ${savedDeviceAccess.fullName} (${savedDeviceAccess.code})`}
                        </span>
                        <ArrowRight strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                      </button>
                    </>
                  )}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 items-stretch">
            {/* Path 1: Accesso Operatore */}
            <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none flex flex-col overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-slate-800 dark:text-white shrink-0">
                  <Briefcase strokeWidth={1.75} className="w-4 h-4" />
                </div>
                <h1 className="text-[14px] sm:text-[15px] font-semibold tracking-normal [word-spacing:0.12em] text-slate-800 dark:text-white leading-snug">
                  Accesso{' '}Operatore
                </h1>
              </div>

              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                <form
                  onSubmit={handleOperatorCodeSubmit}
                  noValidate
                  className="space-y-3"
                >
                  <div>
                    <label
                      htmlFor="access-operator-code"
                      className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5"
                    >
                      Codice Operatore (KVO-XXXXXX)
                    </label>
                    <input
                      id="access-operator-code"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      maxLength={10}
                      value={operatorCodeInput}
                      onChange={(e) => {
                        setOperatorCodeInput(
                          formatAccessCodeInput(e.target.value, 'KVO')
                        );
                        setOperatorLoginError(null);
                      }}
                      placeholder="KVO-8X49M2"
                      className={`w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border text-[15px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors ${
                        operatorLoginError
                          ? 'border-[#DC2626] dark:border-[#EF4444]'
                          : 'border-transparent focus:border-slate-700 dark:focus:border-white focus:bg-white dark:focus:bg-slate-800'
                      }`}
                    />
                  </div>

                  <OperatorPinField
                    id="access-operator-pin"
                    label="PIN Operatore (4–8 cifre)"
                    required
                    value={operatorPinInput}
                    onChange={(val) => {
                      setOperatorPinInput(val);
                      setOperatorLoginError(null);
                    }}
                    placeholder="Inserisci il PIN numerico"
                    disabled={operatorLoginLoading}
                    hasError={Boolean(operatorLoginError)}
                    inputSize="lg"
                  />

                  {operatorLoginError && (
                    <p
                      role="alert"
                      className="text-[12px] font-medium leading-snug text-red-700 dark:text-[#EF4444]"
                    >
                      {operatorLoginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={operatorLoginLoading}
                    className="w-full h-10 sm:h-11 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {operatorLoginLoading ? 'Verifica accesso...' : 'Accedi'}
                    </span>
                    <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] flex flex-col items-center">
                  <button
                    type="button"
                    onClick={openOperatorRegistration}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors py-0.5 cursor-pointer"
                  >
                    <UserPlus strokeWidth={1.75} className="w-3.5 h-3.5" />
                    <span>Primo accesso? Crea profilo Operatore</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Path 2: Accesso Cliente */}
            <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none flex flex-col overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-blue-700 dark:text-[#3B82F6] shrink-0">
                  <User strokeWidth={1.75} className="w-4 h-4" />
                </div>
                <h2 className="text-[14px] sm:text-[15px] font-semibold tracking-normal [word-spacing:0.12em] text-slate-800 dark:text-white leading-snug">
                  Accesso{' '}Cliente
                </h2>
              </div>

              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                <form
                  onSubmit={handleClientCodeSubmit}
                  noValidate
                  className="space-y-3"
                >
                  <div>
                    <label
                      htmlFor="access-client-code"
                      className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5"
                    >
                      Codice Cliente (KVC-XXXXXX)
                    </label>
                    <input
                      id="access-client-code"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      maxLength={10}
                      value={clientCodeInput}
                      onChange={(e) => {
                        setClientCodeInput(
                          formatAccessCodeInput(e.target.value, 'KVC')
                        );
                        setClientLoginError(null);
                      }}
                      placeholder="KVC-3P91R7"
                      className={`w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border text-[15px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors ${
                        clientLoginError
                          ? 'border-[#DC2626] dark:border-[#EF4444]'
                          : 'border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800'
                      }`}
                    />
                  </div>

                  {clientLoginError && (
                    <p
                      role="alert"
                      className="text-[12px] font-medium leading-snug text-red-700 dark:text-[#EF4444]"
                    >
                      {clientLoginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={clientLoginLoading}
                    className="w-full h-10 sm:h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {clientLoginLoading ? 'Verifica codice...' : 'Accedi'}
                    </span>
                    <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] flex flex-col items-center">
                  <button
                    type="button"
                    onClick={openClientRegistration}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-[#2563EB] dark:hover:text-[#3B82F6] transition-colors py-0.5 cursor-pointer"
                  >
                    <UserPlus strokeWidth={1.75} className="w-3.5 h-3.5" />
                    <span>Primo accesso? Crea il tuo profilo</span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Alternative Recovery Login Trigger */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={openPasswordRecovery}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none hover:border-[#2563EB]/50 dark:hover:border-[#3B82F6]/50 text-[12px] sm:text-[13px] font-medium text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <KeyRound strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0 text-blue-700 dark:text-[#3B82F6]" />
              <span>Codice KVO/KVC dimenticato? Accedi con Nome e Password</span>
            </button>
          </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 1B: PASSWORD RECOVERY LOGIN (Nome e cognome + Password privata)  */}
        {/* ===================================================================== */}
        {view === 'password_recovery' && (
          <form
            onSubmit={handleRecoverySubmit}
            noValidate
            className="w-full max-w-md mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound
                  strokeWidth={1.75}
                  className="w-4 h-4 text-blue-700 dark:text-[#3B82F6] shrink-0"
                />
                <h1 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white leading-snug">
                  Accedi con Nome e Password
                </h1>
              </div>
              <button
                type="button"
                disabled={recoveryLoading}
                onClick={() => {
                  setRecoveryError(null);
                  setView('gateway');
                }}
                className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>Indietro</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              {recoveryError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                >
                  {recoveryError}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="recovery-full-name"
                  className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                >
                  Nome e cognome *
                </label>
                <input
                  id="recovery-full-name"
                  type="text"
                  autoFocus
                  autoComplete="name"
                  autoCapitalize="words"
                  autoCorrect="off"
                  disabled={recoveryLoading}
                  value={recoveryFullName}
                  onChange={(e) =>
                    applyProperNameInputChange(e, (formatted) => {
                      setRecoveryFullName(formatted);
                      setRecoveryError(null);
                    })
                  }
                  onBlur={() =>
                    setRecoveryFullName((prev) => finalizeProperName(prev))
                  }
                  placeholder="Es. Marco Rossi"
                  className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors disabled:opacity-50"
                />
              </div>

              <PrivatePasswordField
                id="recovery-private-password"
                label="Password privata"
                required
                value={recoveryPassword}
                onChange={(val) => {
                  setRecoveryPassword(val);
                  setRecoveryError(null);
                }}
                placeholder="Inserisci la tua password privata"
                autoComplete="current-password"
                accent="blue"
                disabled={recoveryLoading}
                hasError={Boolean(recoveryError)}
              />

              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                Funziona sia per profili Operatore (KVO) sia per profili Cliente (KVC). All&apos;accesso il codice verrà recuperato e risalvato automaticamente su questo dispositivo.
              </p>

              <button
                type="submit"
                disabled={recoveryLoading}
                className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>
                  {recoveryLoading ? 'Verifica credenziali...' : 'Accedi e recupera codice'}
                </span>
                <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* ===================================================================== */}
        {/* VIEW 2: OPERATOR REGISTRATION                                         */}
        {/* ===================================================================== */}
        {view === 'operator_register' && (
          <form
            onSubmit={handleOperatorRegisterSubmit}
            noValidate
            className="w-full max-w-md mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-3">
              <h1 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white">
                Nuovo profilo Operatore
              </h1>
              <button
                type="button"
                onClick={() => {
                  setOpRegError(null);
                  setView('gateway');
                }}
                className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <ArrowLeft strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>Indietro</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              {opRegError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                >
                  {opRegError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="op-reg-first"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Nome *
                  </label>
                  <input
                    id="op-reg-first"
                    type="text"
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="words"
                    autoCorrect="off"
                    value={opFirstName}
                    onChange={(e) =>
                      applyProperNameInputChange(e, (formatted) => {
                        setOpFirstName(formatted);
                        setOpRegError(null);
                      })
                    }
                    onBlur={() => setOpFirstName((prev) => finalizeProperName(prev))}
                    placeholder="Es. Luca"
                    className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-slate-700 dark:focus:border-white focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="op-reg-last"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Cognome *
                  </label>
                  <input
                    id="op-reg-last"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="words"
                    autoCorrect="off"
                    value={opLastName}
                    onChange={(e) =>
                      applyProperNameInputChange(e, (formatted) => {
                        setOpLastName(formatted);
                        setOpRegError(null);
                      })
                    }
                    onBlur={() => setOpLastName((prev) => finalizeProperName(prev))}
                    placeholder="Es. Bianchi"
                    className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-slate-700 dark:focus:border-white focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <OperatorPinField
                id="op-reg-pin"
                label="PIN Operatore (4–8 cifre)"
                required
                value={opPin}
                onChange={(val) => {
                  setOpPin(val);
                  setOpRegError(null);
                }}
                placeholder="Da 4 a 8 cifre numeriche"
                helperText="Obbligatorio per accedere all'Area Operatore insieme al codice KVO. Puoi modificarlo in qualsiasi momento nelle impostazioni profilo."
                accent="neutral"
                disabled={opRegLoading}
              />

              <PrivatePasswordField
                id="op-reg-password"
                label="Password privata"
                required
                value={opPrivatePassword}
                onChange={(val) => {
                  setOpPrivatePassword(val);
                  setOpRegError(null);
                }}
                placeholder="Almeno 4 caratteri"
                helperText="Ti permette di recuperare il codice KVO e l'accesso tramite Nome, Cognome e Password."
                accent="neutral"
                disabled={opRegLoading}
              />

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="op-reg-qual"
                  className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                >
                  Qualifica / Studio (opzionale)
                </label>
                <input
                  id="op-reg-qual"
                  type="text"
                  autoComplete="off"
                  value={opQualification}
                  onChange={(e) => setOpQualification(e.target.value)}
                  placeholder="Es. Chinesiologo · Studio Kinevalis"
                  className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-slate-700 dark:focus:border-white focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                />
              </div>

              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                Verrà generato automaticamente il tuo Codice Operatore univoco{' '}
                <span className="font-semibold text-slate-800 dark:text-white">
                  KVO-XXXXXX
                </span>{' '}
                per accedere in sicurezza da qualsiasi dispositivo e isolare i tuoi clienti.
              </p>

              <button
                type="submit"
                disabled={opRegLoading}
                className="w-full h-11 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>
                  {opRegLoading ? 'Creazione profilo...' : 'Crea profilo Operatore'}
                </span>
                <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* ===================================================================== */}
        {/* VIEW 3: OPERATOR CREATED (Display KVO-XXXXXX + Copy + Warning)        */}
        {/* ===================================================================== */}
        {view === 'operator_created' && createdOperator && (
          <section className="w-full max-w-md mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/90 dark:border-[#222225]">
              <h1 className="text-[16px] font-semibold tracking-tight text-slate-800 dark:text-white">
                Il tuo Codice Operatore personale
              </h1>
              <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                {createdOperator.firstName} {createdOperator.lastName}
                {createdOperator.qualification
                  ? ` · ${createdOperator.qualification}`
                  : ''}
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] p-4 flex flex-col items-center gap-3 text-center">
                <span className="text-[24px] sm:text-[26px] font-bold tracking-[0.12em] tabular-nums text-slate-800 dark:text-white select-all">
                  {createdOperator.operatorCode}
                </span>

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextSafe(createdOperator.operatorCode);
                    if (ok) {
                      setCopiedOpCode(true);
                      window.setTimeout(() => setCopiedOpCode(false), 2000);
                    }
                  }}
                  className="h-9 px-3.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-semibold text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedOpCode ? (
                    <Check strokeWidth={2} className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" />
                  ) : (
                    <Copy strokeWidth={1.75} className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedOpCode ? 'Codice copiato' : 'Copia codice'}</span>
                </button>
              </div>

              <div className="rounded-[10px] border border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/60 px-3.5 py-3 flex items-start gap-2.5">
                <AlertTriangle
                  strokeWidth={1.75}
                  className="w-4 h-4 text-orange-800 dark:text-[#F97316] shrink-0 mt-0.5"
                />
                <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                  Conserva questo codice pubblico{' '}
                  <span className="font-semibold text-slate-800 dark:text-white">
                    {createdOperator.operatorCode}
                  </span>{' '}
                  (da condividere con i clienti per l&apos;associazione) insieme al tuo{' '}
                  <span className="font-semibold text-slate-800 dark:text-white">
                    PIN Operatore personale
                  </span>
                  : entrambi serviranno per accedere alla tua area Operatore. Potrai sempre rivederli o modificare il PIN dal pannello profilo.
                </p>
              </div>

              {migratedLocalClientsCount > 0 && (
                <p className="text-[12px] text-emerald-800 dark:text-[#10B981] font-medium">
                  {migratedLocalClientsCount === 1
                    ? '1 cliente già presente su questo dispositivo è stato associato automaticamente al tuo profilo.'
                    : `${migratedLocalClientsCount} clienti già presenti su questo dispositivo sono stati associati automaticamente al tuo profilo.`}
                </p>
              )}

              <button
                type="button"
                onClick={() => onEnterOperatorHome(createdOperator)}
                className="w-full h-11 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Entra nella Home Operatore</span>
                <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* VIEW 3B: LEGACY OPERATOR PIN SETUP (First login without saved PIN)    */}
        {/* ===================================================================== */}
        {view === 'operator_pin_setup' && pendingLegacyOperator && (
          <form
            onSubmit={handleLegacyOperatorPinSubmit}
            noValidate
            className="w-full max-w-md mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] flex items-center justify-center text-slate-800 dark:text-white shrink-0">
                  <ShieldCheck strokeWidth={1.75} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white truncate">
                    Imposta il tuo PIN Operatore
                  </h1>
                  <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate">
                    {pendingLegacyOperator.firstName} {pendingLegacyOperator.lastName} ·{' '}
                    <span className="tabular-nums font-semibold">
                      {pendingLegacyOperator.operatorCode}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={legacyPinSaving}
                onClick={() => {
                  setPendingLegacyOperator(null);
                  setLegacyPin('');
                  setLegacyPinConfirm('');
                  setLegacyPinError(null);
                  setView('gateway');
                }}
                className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>Indietro</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                Il tuo profilo Operatore non ha ancora un PIN personale configurato. Imposta ora un PIN numerico (4–8 cifre) per proteggere l&apos;accesso al tuo codice{' '}
                <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
                  {pendingLegacyOperator.operatorCode}
                </span>{' '}
                e accedere subito alla Home.
              </p>

              {legacyPinError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                >
                  {legacyPinError}
                </div>
              )}

              <OperatorPinField
                id="legacy-op-pin"
                label="Nuovo PIN Operatore (4–8 cifre)"
                required
                autoFocus
                value={legacyPin}
                onChange={(val) => {
                  setLegacyPin(val);
                  setLegacyPinError(null);
                }}
                placeholder="Da 4 a 8 cifre"
                disabled={legacyPinSaving}
                hasError={Boolean(legacyPinError)}
              />

              <OperatorPinField
                id="legacy-op-pin-confirm"
                label="Conferma PIN Operatore"
                required
                value={legacyPinConfirm}
                onChange={(val) => {
                  setLegacyPinConfirm(val);
                  setLegacyPinError(null);
                }}
                placeholder="Ripeti il PIN scelto"
                disabled={legacyPinSaving}
                hasError={Boolean(legacyPinError)}
              />

              <button
                type="submit"
                disabled={legacyPinSaving}
                className="w-full h-11 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <KeyRound strokeWidth={1.75} className="w-4 h-4" />
                <span>
                  {legacyPinSaving
                    ? 'Salvataggio PIN...'
                    : 'Salva PIN ed entra nella Home'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* ===================================================================== */}
        {/* VIEW 4: CLIENT SELF-REGISTRATION (with optional KVO-XXXXXX link)      */}
        {/* ===================================================================== */}
        {view === 'client_register' && (
          <form
            onSubmit={handleClientRegisterSubmit}
            noValidate
            className="w-full max-w-lg mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  Crea il tuo profilo
                </h1>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  Dati essenziali per iniziare subito in Vista Cliente
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegError(null);
                  setView('gateway');
                }}
                className="h-9 px-3 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <ArrowLeft strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>Indietro</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {regError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                >
                  {regError}
                </div>
              )}

              {/* Optional Profile Photo */}
              <div className="space-y-2">
                <label className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  Foto profilo (opzionale)
                </label>
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    disabled={regAvatarProcessing}
                    onClick={() => regAvatarInputRef.current?.click()}
                    aria-label="Seleziona foto profilo dalla galleria o fotocamera"
                    className="rounded-full shrink-0 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 dark:focus-visible:ring-white/30"
                  >
                    <ClientAvatar
                      client={{
                        firstName: regFirstName || 'N',
                        lastName: regLastName || 'P',
                        avatarUrl: regAvatarUrl,
                      }}
                      size="lg"
                      showCameraBadge
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <input
                      ref={regAvatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleRegAvatarChange}
                      className="sr-only"
                      aria-label="Carica foto profilo"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={regAvatarProcessing}
                        onClick={() => regAvatarInputRef.current?.click()}
                        className="h-8 px-3 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-800 dark:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Camera strokeWidth={1.75} className="w-3.5 h-3.5" />
                        <span>
                          {regAvatarProcessing
                            ? 'Elaborazione...'
                            : regAvatarUrl
                            ? 'Cambia foto'
                            : 'Scegli foto'}
                        </span>
                      </button>
                      {regAvatarUrl && (
                        <button
                          type="button"
                          onClick={() => setRegAvatarUrl(undefined)}
                          aria-label="Rimuovi foto"
                          className="h-8 w-8 rounded-[8px] border border-slate-200/90 dark:border-[#2C2C2E] text-red-700 dark:text-[#EF4444] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E8E93] mt-1">
                      Galleria o fotocamera · ridimensionamento automatico 256×256 px
                    </p>
                    {regAvatarError && (
                      <p className="text-[11px] text-red-700 dark:text-[#EF4444] mt-1">
                        {regAvatarError}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="reg-first-name"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Nome *
                  </label>
                  <input
                    id="reg-first-name"
                    type="text"
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="words"
                    autoCorrect="off"
                    value={regFirstName}
                    onChange={(e) =>
                      applyProperNameInputChange(e, (formatted) => {
                        setRegFirstName(formatted);
                        setRegError(null);
                      })
                    }
                    onBlur={() => setRegFirstName((prev) => finalizeProperName(prev))}
                    placeholder="Es. Marco"
                    className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="reg-last-name"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Cognome *
                  </label>
                  <input
                    id="reg-last-name"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="words"
                    autoCorrect="off"
                    value={regLastName}
                    onChange={(e) =>
                      applyProperNameInputChange(e, (formatted) => {
                        setRegLastName(formatted);
                        setRegError(null);
                      })
                    }
                    onBlur={() => setRegLastName((prev) => finalizeProperName(prev))}
                    placeholder="Es. Rossi"
                    className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <PrivatePasswordField
                id="reg-private-password"
                label="Password privata"
                required
                value={regPrivatePassword}
                onChange={(val) => {
                  setRegPrivatePassword(val);
                  setRegError(null);
                }}
                placeholder="Almeno 4 caratteri"
                helperText="Ti permette di recuperare il codice KVC accedendo con Nome, Cognome e Password."
                accent="blue"
                disabled={regSubmitting}
              />

              <BirthDateSelector
                idPrefix="reg-birth"
                label="Data di nascita"
                required
                value={regBirthDate}
                onChange={(next) => {
                  setRegBirthDate(next);
                  setRegError(null);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <span className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                    Sesso *
                  </span>
                  <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
                    <button
                      type="button"
                      onClick={() => setRegSex('M')}
                      className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                        regSex === 'M'
                          ? 'bg-white dark:bg-[#2C2C2E] text-blue-700 dark:text-[#3B82F6] font-semibold'
                          : 'text-slate-600 dark:text-[#8E8E93]'
                      }`}
                    >
                      Uomo (M)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegSex('F')}
                      className={`h-9 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                        regSex === 'F'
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
                    htmlFor="reg-height"
                    className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                  >
                    Altezza *
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="reg-height"
                      type="number"
                      min={0}
                      max={MAX_HEIGHT_CM}
                      step="0.1"
                      inputMode="decimal"
                      autoComplete="off"
                      value={regHeightCm}
                      onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                      onChange={(e) => {
                        const nextVal = sanitizeClampedHeightChange(e);
                        setRegHeightCm(nextVal);
                        setRegError(null);
                      }}
                      placeholder="178"
                      aria-invalid={exceedsNumericLimit(regHeightCm, MAX_HEIGHT_CM)}
                      className={`w-full h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border px-3 pr-10 text-[14px] tabular-nums text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                        exceedsNumericLimit(regHeightCm, MAX_HEIGHT_CM)
                          ? 'border-[#DC2626] dark:border-[#EF4444] bg-white dark:bg-[#111113]'
                          : 'border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800'
                      }`}
                    />
                    <span className="pointer-events-none absolute right-2.5 text-[11px] text-slate-600 dark:text-[#8E8E93]">
                      cm
                    </span>
                  </div>
                  {exceedsNumericLimit(regHeightCm, MAX_HEIGHT_CM) && (
                    <p
                      role="alert"
                      className="text-[11px] font-medium text-red-700 dark:text-[#EF4444]"
                    >
                      {HEIGHT_MAX_ERROR}
                    </p>
                  )}
                </div>
              </div>

              {/* Optional Operator Code (KVO-XXXXXX) */}
              <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] flex flex-col gap-1">
                <label
                  htmlFor="reg-operator-code"
                  className="text-[12px] font-medium text-slate-600 dark:text-[#8E8E93]"
                >
                  Codice Operatore (opzionale)
                </label>
                <input
                  id="reg-operator-code"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  maxLength={10}
                  value={regOperatorCode}
                  onChange={(e) => {
                    setRegOperatorCode(formatAccessCodeInput(e.target.value, 'KVO'));
                    setRegError(null);
                  }}
                  placeholder="KVO-8X49M2"
                  className="h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 px-3 text-[14px] font-semibold tracking-wider tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/45 focus:outline-none transition-colors"
                />
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  Se seguito da un professionista su Kinevalis, inserisci il suo codice per collegare subito il profilo (potrai farlo anche in seguito).
                </p>
              </div>

              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>
                  {regSubmitting ? 'Creazione profilo...' : 'Crea profilo'}
                </span>
                <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* ===================================================================== */}
        {/* VIEW 5: CLIENT CREATED (Show KVC-XXXXXX + Copy -> PIN Choice)         */}
        {/* ===================================================================== */}
        {view === 'client_created' && pendingClient && (
          <section className="w-full max-w-md mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/90 dark:border-[#222225] flex items-center gap-3">
              <ClientAvatar client={pendingClient} size="md" />
              <div className="min-w-0">
                <h1 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white truncate">
                  Il tuo Codice Cliente personale
                </h1>
                <p className="text-[12px] text-slate-600 dark:text-[#8E8E93] truncate">
                  {pendingClient.firstName} {pendingClient.lastName}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] p-4 flex flex-col items-center gap-3 text-center">
                <span className="text-[24px] sm:text-[26px] font-bold tracking-[0.12em] tabular-nums text-blue-700 dark:text-[#3B82F6] select-all">
                  {pendingClient.inviteCode}
                </span>

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextSafe(pendingClient.inviteCode);
                    if (ok) {
                      setCopiedClientCode(true);
                      window.setTimeout(() => setCopiedClientCode(false), 2000);
                    }
                  }}
                  className="h-9 px-3.5 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-semibold text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedClientCode ? (
                    <Check strokeWidth={2} className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" />
                  ) : (
                    <Copy strokeWidth={1.75} className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedClientCode ? 'Codice copiato' : 'Copia codice'}</span>
                </button>
              </div>

              <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                Conservalo: ti servirà per accedere da un nuovo dispositivo o per collegarti al tuo Operatore. Lo ritroverai sempre toccando la tua foto profilo.
              </p>

              {linkedOperatorName && (
                <p className="text-[12px] font-medium text-emerald-800 dark:text-[#10B981]">
                  Profilo collegato a {linkedOperatorName}.
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowPinInputs(false);
                  setChoicePin('');
                  setChoicePinConfirm('');
                  setChoicePinError(null);
                  setView('client_pin_choice');
                }}
                className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Continua</span>
                <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* VIEW 6: OPTIONAL 4-DIGIT CLIENT PRIVACY PIN CHOICE                    */}
        {/* ===================================================================== */}
        {view === 'client_pin_choice' && pendingClient && (
          <section className="w-full max-w-md mx-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/90 dark:border-[#222225] flex items-center gap-3">
              <div className="h-9 w-9 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] flex items-center justify-center text-blue-700 dark:text-[#3B82F6] shrink-0">
                <ShieldCheck strokeWidth={1.75} className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  Proteggi la tua privacy con un PIN a 4 cifre
                </h1>
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate">
                  {pendingClient.firstName} {pendingClient.lastName} · Scelta opzionale
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                Alla riapertura dell&apos;app potrai sbloccare rapidamente con il tuo PIN a 4 cifre invece di reinserire il codice lungo, oppure entrare direttamente senza alcun blocco.
              </p>

              {!showPinInputs ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={choicePinSaving}
                    onClick={() => {
                      setShowPinInputs(true);
                      setChoicePin('');
                      setChoicePinConfirm('');
                      setChoicePinError(null);
                    }}
                    className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Lock strokeWidth={1.75} className="w-4 h-4" />
                    <span>Imposta PIN a 4 cifre</span>
                  </button>

                  <button
                    type="button"
                    disabled={choicePinSaving}
                    onClick={() => void handleSkipOptionalPin()}
                    className="w-full h-11 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[13px] font-medium text-slate-800 dark:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {choicePinSaving
                        ? 'Accesso in corso...'
                        : 'Salta (entra senza PIN)'}
                    </span>
                    <ArrowRight strokeWidth={1.75} className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSaveOptionalPin} noValidate className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="choice-pin"
                        className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                      >
                        PIN (4 cifre)
                      </label>
                      <input
                        id="choice-pin"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        autoFocus
                        maxLength={4}
                        value={choicePin}
                        onChange={(e) => {
                          setChoicePin(sanitizeFourDigitPinInput(e.target.value));
                          setChoicePinError(null);
                        }}
                        placeholder="••••"
                        className="w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white placeholder:tracking-[0.35em] placeholder:text-slate-400 focus:outline-none transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="choice-pin-confirm"
                        className="block text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                      >
                        Conferma PIN
                      </label>
                      <input
                        id="choice-pin-confirm"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={4}
                        value={choicePinConfirm}
                        onChange={(e) => {
                          setChoicePinConfirm(
                            sanitizeFourDigitPinInput(e.target.value)
                          );
                          setChoicePinError(null);
                        }}
                        placeholder="••••"
                        className="w-full h-11 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-slate-800 text-center text-base font-semibold tracking-[0.5em] tabular-nums text-slate-800 dark:text-white placeholder:tracking-[0.35em] placeholder:text-slate-400 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {choicePinError && (
                    <p
                      role="alert"
                      className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                    >
                      {choicePinError}
                    </p>
                  )}

                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={choicePinSaving}
                      className="w-full h-11 rounded-[10px] bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound strokeWidth={1.75} className="w-4 h-4" />
                      <span>
                        {choicePinSaving
                          ? 'Salvataggio...'
                          : 'Salva PIN ed entra'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={choicePinSaving}
                      onClick={() => void handleSkipOptionalPin()}
                      className="w-full h-10 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Salta (entra senza PIN)
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
