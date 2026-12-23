import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import type { AppRole, ClientProfile } from '../types/anthropometry';
import type {
  ClientNutritionState,
  WeeklyWellnessEntry,
  WeeklyWellnessFlags,
  WeeklyWellnessScores,
} from '../types/nutrition';
import { formatItalianDate, getTodayIsoDate } from '../utils/calculations';
import {
  calculateDiary7DayAverageKcal,
  calculateEnergyAvailability,
  computeWellnessAverage,
  getWellnessScoreBand,
  getWellnessScoreTextClass,
} from '../utils/energyManagement';
import { getLatestClientBiometrics } from '../utils/nutrition';
import { AccordionCard, type PreviewTone } from './ui/AccordionCard';

export type RequiredWellnessScoreKey = Exclude<keyof WeeklyWellnessScores, 'libido'>;

export const WELLNESS_INDICATORS: Array<{
  key: keyof WeeklyWellnessScores;
  label: string;
  helper: string;
  optional?: boolean;
}> = [
  {
    key: 'sleep',
    label: 'Qualità sonno',
    helper: '1 = pessimo / risvegli frequenti · 5 = ristoratore',
  },
  {
    key: 'daytimeEnergy',
    label: 'Energia diurna',
    helper: '1 = spossatezza costante · 5 = energia stabile',
  },
  {
    key: 'hungerSatiety',
    label: 'Fame / Sazietà',
    helper: '1 = fame ingestibile o inappetenza · 5 = ben regolata',
  },
  {
    key: 'moodIrritability',
    label: 'Umore / Irritabilità',
    helper: '1 = forte irritabilità o tono basso · 5 = sereno',
  },
  {
    key: 'muscleRecovery',
    label: 'Recupero muscolare',
    helper: '1 = indolenzimento cronico · 5 = recupero pieno',
  },
  {
    key: 'trainingPerformance',
    label: 'Performance in allenamento',
    helper: '1 = calo netto di carichi/ritmo · 5 = ottima',
  },
  {
    key: 'libido',
    label: 'Libido / Funzione riproduttiva',
    helper: 'Opzionale · 1 = molto ridotta · 5 = regolare',
    optional: true,
  },
  {
    key: 'injuryIllness',
    label: 'Infortuni / Malattie',
    helper: '1 = infortunio o infezioni frequenti · 5 = nessuno',
  },
];

export const INITIAL_WELLNESS_SCORES: WeeklyWellnessScores = {
  sleep: 4,
  daytimeEnergy: 4,
  hungerSatiety: 4,
  moodIrritability: 4,
  muscleRecovery: 4,
  trainingPerformance: 4,
  libido: null,
  injuryIllness: 5,
};

export const INITIAL_WELLNESS_FLAGS: WeeklyWellnessFlags = {
  menstrualChanges: false,
  persistentFatigue: false,
  restrictiveEating: false,
};

export function computeClientEaSnapshot(client: ClientProfile, dateIso: string): number | null {
  const biometrics = getLatestClientBiometrics(client);
  const eCfg = client.nutrition.energySafety.config;
  const tCfg = client.nutrition.targetConfig;
  const diary7d = calculateDiary7DayAverageKcal(client.nutrition.dailyLogs, dateIso);
  const eiKcal =
    eCfg.eiSource === 'diary7d'
      ? diary7d.averageKcal
      : tCfg.targetKcal > 0
      ? tCfg.targetKcal
      : null;

  const ea = calculateEnergyAvailability({
    eiKcal,
    eeeKcal: eCfg.eeeDailyKcal,
    ffmKg: biometrics.ffmKg,
  });

  return ea.calculable ? ea.value : null;
}

interface DailyWellnessFormBodyProps {
  sex: 'M' | 'F';
  scores: WeeklyWellnessScores;
  flags: WeeklyWellnessFlags;
  notes: string;
  clientFacing?: boolean;
  onSetScore: (key: keyof WeeklyWellnessScores, value: number | null) => void;
  onToggleFlag: (key: keyof WeeklyWellnessFlags) => void;
  onChangeNotes: (notes: string) => void;
}

export function DailyWellnessFormBody({
  sex,
  scores,
  flags,
  notes,
  clientFacing = false,
  onSetScore,
  onToggleFlag,
  onChangeNotes,
}: DailyWellnessFormBodyProps) {
  return (
    <>
      {/* 8 Wellness Indicators (1–5 scale, Emerald Green accent) */}
      <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
        {WELLNESS_INDICATORS.map((ind) => {
          const currentVal = scores[ind.key];
          return (
            <div
              key={ind.key}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium text-slate-800 dark:text-white">
                    {ind.label}
                  </span>
                  {ind.optional && (
                    <span className="text-[10px] text-slate-600 dark:text-[#8E8E93]">
                      (opzionale)
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] mt-0.5">
                  {ind.helper}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {[1, 2, 3, 4, 5].map((num) => {
                  const selected = currentVal === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => onSetScore(ind.key, num)}
                      aria-label={`${ind.label}: ${num} su 5`}
                      aria-pressed={selected}
                      className={`h-9 w-9 rounded-[8px] text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#000000]'
                          : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E]'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
                {ind.optional && (
                  <button
                    type="button"
                    onClick={() => onSetScore('libido', null)}
                    aria-pressed={currentVal === null}
                    className={`h-9 px-2.5 rounded-[8px] text-[11px] font-medium transition-colors cursor-pointer ${
                      currentVal === null
                        ? 'bg-slate-800 dark:bg-white text-white dark:text-[#000000] font-semibold'
                        : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Salta
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Flags + Notes */}
      <div className="p-4 border-t border-slate-200/90 dark:border-[#222225] space-y-3">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-800 dark:text-white">
            {clientFacing ? 'Segnalazioni aggiuntive (se presenti)' : 'Segnali clinici rapidi'}
          </div>

          {sex === 'F' && (
            <label className="flex items-start gap-2.5 p-2.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] cursor-pointer">
              <input
                type="checkbox"
                checked={flags.menstrualChanges}
                onChange={() => onToggleFlag('menstrualChanges')}
                className="mt-0.5 h-4 w-4 rounded accent-[#059669] cursor-pointer"
              />
              <div className="text-xs">
                <div className="font-medium text-slate-800 dark:text-white">
                  Alterazioni del ciclo mestruale
                </div>
                <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  Irregolarità o cambiamenti recenti del ciclo
                </div>
              </div>
            </label>
          )}

          <label className="flex items-start gap-2.5 p-2.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] cursor-pointer">
            <input
              type="checkbox"
              checked={flags.persistentFatigue}
              onChange={() => onToggleFlag('persistentFatigue')}
              className="mt-0.5 h-4 w-4 rounded accent-[#059669] cursor-pointer"
            />
            <div className="text-xs">
              <div className="font-medium text-slate-800 dark:text-white">
                Stanchezza persistente
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                Affaticamento non risolto dal riposo abituale
              </div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-[10px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] cursor-pointer">
            <input
              type="checkbox"
              checked={flags.restrictiveEating}
              onChange={() => onToggleFlag('restrictiveEating')}
              className="mt-0.5 h-4 w-4 rounded accent-[#059669] cursor-pointer"
            />
            <div className="text-xs">
              <div className="font-medium text-slate-800 dark:text-white">
                Rapporto difficile o restrittivo con il cibo
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                Rigidità alimentare o disagio nella gestione dei pasti
              </div>
            </div>
          </label>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
            Note brevi (opzionale)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            maxLength={220}
            placeholder="Es. giornata di carico elevato, sonno ridotto, stress lavorativo..."
            className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs sm:text-[13px] text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
          />
        </div>
      </div>
    </>
  );
}

interface DailyWellnessAccordionProps {
  role: AppRole;
  isPersonalProfile?: boolean;
  openTriggerNonce?: number;
  client: ClientProfile;
  todayIso: string;
  onOpenWellnessAnalysis?: () => void;
  onUpdateNutrition: (updater: (prev: ClientNutritionState) => ClientNutritionState) => void;
}

export function DailyWellnessAccordion({
  role,
  isPersonalProfile = false,
  openTriggerNonce,
  client,
  todayIso,
  onOpenWellnessAnalysis,
  onUpdateNutrition,
}: DailyWellnessAccordionProps) {
  const biometrics = useMemo(() => getLatestClientBiometrics(client), [client]);

  const sortedHistory = useMemo(() => {
    return [...client.nutrition.energySafety.wellnessHistory].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [client.nutrition.energySafety.wellnessHistory]);

  const todayEntry = useMemo<WeeklyWellnessEntry | null>(() => {
    return sortedHistory.find((w) => w.date === todayIso) ?? null;
  }, [sortedHistory, todayIso]);

  const latestHistoricalEntry = sortedHistory[0] ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [scores, setScores] = useState<WeeklyWellnessScores>(() =>
    todayEntry ? { ...todayEntry.scores } : { ...INITIAL_WELLNESS_SCORES }
  );
  const [flags, setFlags] = useState<WeeklyWellnessFlags>(() =>
    todayEntry ? { ...todayEntry.flags } : { ...INITIAL_WELLNESS_FLAGS }
  );
  const [notes, setNotes] = useState<string>(() => todayEntry?.notes ?? '');
  const [savedToast, setSavedToast] = useState<'saved' | 'updated' | null>(null);

  useEffect(() => {
    setIsOpen(false);
    setSavedToast(null);
  }, [client.id, todayIso, role]);

  useEffect(() => {
    if (openTriggerNonce && openTriggerNonce > 0) {
      setIsOpen(true);
    }
  }, [openTriggerNonce]);

  useEffect(() => {
    if (todayEntry) {
      setScores({ ...todayEntry.scores });
      setFlags({ ...todayEntry.flags });
      setNotes(todayEntry.notes ?? '');
    } else {
      setScores({ ...INITIAL_WELLNESS_SCORES });
      setFlags({ ...INITIAL_WELLNESS_FLAGS });
      setNotes('');
    }
  }, [client.id, todayIso, todayEntry?.id, todayEntry?.createdAt]);

  const handleSetScore = (key: keyof WeeklyWellnessScores, value: number | null) => {
    if (key === 'libido') {
      setScores((prev) => ({ ...prev, libido: value }));
    } else if (value !== null) {
      setScores((prev) => ({ ...prev, [key as RequiredWellnessScoreKey]: value }));
    }
  };

  const handleToggleFlag = (key: keyof WeeklyWellnessFlags) => {
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSaveDailyWellness = () => {
    const liveTodayIso = getTodayIsoDate();
    const isUpdate = todayEntry !== null && todayEntry.date === liveTodayIso;

    const cleanFlags: WeeklyWellnessFlags = {
      menstrualChanges: biometrics.sex === 'F' ? flags.menstrualChanges : false,
      persistentFatigue: flags.persistentFatigue,
      restrictiveEating: flags.restrictiveEating,
    };

    const entry: WeeklyWellnessEntry = {
      id: isUpdate ? todayEntry.id : `dw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: liveTodayIso,
      createdAt: new Date().toISOString(),
      scores: { ...scores },
      averageScore: computeWellnessAverage(scores),
      flags: cleanFlags,
      eaSnapshot: computeClientEaSnapshot(client, liveTodayIso),
      notes: notes.trim() ? notes.trim() : undefined,
    };

    onUpdateNutrition((prev) => ({
      ...prev,
      energySafety: {
        ...prev.energySafety,
        wellnessHistory: [
          entry,
          ...prev.energySafety.wellnessHistory.filter((w) => w.date !== liveTodayIso),
        ],
      },
    }));

    setSavedToast(isUpdate ? 'updated' : 'saved');
    window.setTimeout(() => setSavedToast(null), 1800);
  };

  // ============================================================================
  // OPERATOR VIEW (External Clients): Strictly Read-Only (shows completion,
  // 3-band colored average, compiled indicators, clinical flags, Safety Engine link)
  // ============================================================================
  if (role === 'operator' && !isPersonalProfile) {
    const operatorPreviewText = todayEntry
      ? `Compilato oggi • Media ${todayEntry.averageScore.toFixed(2)}/5`
      : 'Non compilato oggi';

    const operatorPreviewTone: PreviewTone = todayEntry
      ? getWellnessScoreBand(todayEntry.averageScore)
      : 'neutral';

    const activeFlagLabels: string[] = [];
    if (todayEntry?.flags.menstrualChanges) activeFlagLabels.push('Alterazioni ciclo mestruale');
    if (todayEntry?.flags.persistentFatigue) activeFlagLabels.push('Stanchezza persistente');
    if (todayEntry?.flags.restrictiveEating) activeFlagLabels.push('Rapporto restrittivo con il cibo');

    return (
      <AccordionCard
        title="Daily Wellness"
        subtitle={
          todayEntry
            ? `Compilato dal cliente il ${formatItalianDate(todayEntry.date)} · Sola lettura`
            : latestHistoricalEntry
            ? `Ultimo compilato: ${formatItalianDate(latestHistoricalEntry.date)} · Sola lettura`
            : 'In attesa di compilazione da Vista Cliente'
        }
        preview={operatorPreviewText}
        previewTone={operatorPreviewTone}
        open={isOpen}
        onOpenChange={setIsOpen}
        noPadding
      >
        {todayEntry ? (
          <div>
            <div className="px-4 py-2.5 border-b border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/40 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-[#8E8E93]">
                Oggi · {formatItalianDate(todayEntry.date)}
              </span>
              <span
                className={`text-xs font-semibold tabular-nums ${getWellnessScoreTextClass(
                  todayEntry.averageScore
                )}`}
              >
                Media: {todayEntry.averageScore.toFixed(2)} / 5
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-slate-200/80 dark:divide-[#222225] border-b border-slate-200/90 dark:border-[#222225]">
              {WELLNESS_INDICATORS.map((ind) => {
                const val = todayEntry.scores[ind.key];
                return (
                  <div key={ind.key} className="px-3.5 py-2.5">
                    <div className="text-[11px] text-slate-600 dark:text-[#8E8E93] truncate">
                      {ind.label}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                      {val !== null ? `${val} / 5` : '—'}
                    </div>
                  </div>
                );
              })}
            </div>

            {(activeFlagLabels.length > 0 || todayEntry.notes) && (
              <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] space-y-2 text-xs">
                {activeFlagLabels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeFlagLabels.map((label) => (
                      <span
                        key={label}
                        className="px-2 py-0.5 rounded-md border border-[#EF4444]/30 bg-[#EF4444]/10 text-[11px] font-medium text-red-700 dark:text-[#EF4444]"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}
                {todayEntry.notes && (
                  <p className="text-slate-600 dark:text-[#8E8E93] leading-relaxed">
                    <span className="font-medium text-slate-800 dark:text-white">Note: </span>
                    {todayEntry.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="px-4 py-3.5 border-b border-slate-200/90 dark:border-[#222225] space-y-1.5">
            <p className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed">
              Il cliente non ha ancora compilato il Daily Wellness di oggi ({formatItalianDate(todayIso)}).
            </p>
            {latestHistoricalEntry && (
              <div className="text-xs text-slate-600 dark:text-[#8E8E93] tabular-nums">
                Ultima compilazione ({formatItalianDate(latestHistoricalEntry.date)}):{' '}
                <span
                  className={`font-semibold ${getWellnessScoreTextClass(
                    latestHistoricalEntry.averageScore
                  )}`}
                >
                  Media {latestHistoricalEntry.averageScore.toFixed(2)}/5
                </span>
              </div>
            )}
          </div>
        )}

        {onOpenWellnessAnalysis && (
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-600 dark:text-[#8E8E93] tabular-nums">
              Storico: {sortedHistory.length}{' '}
              {sortedHistory.length === 1 ? 'valutazione' : 'valutazioni'}
            </span>
            <button
              type="button"
              onClick={onOpenWellnessAnalysis}
              className="text-xs font-medium text-emerald-800 dark:text-[#10B981] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity cursor-pointer"
            >
              <span>Storico e Safety Engine</span>
              <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </AccordionCard>
    );
  }

  // ============================================================================
  // INTERACTIVE DAILY WELLNESS:
  // - Client View: hides numeric averages, colored score bands, and Safety Engine
  // - Operator Personal Profile: full interactive form + Operator average & Safety link
  // ============================================================================
  const isPersonalOperator = role === 'operator' && isPersonalProfile;

  const previewText = isPersonalOperator
    ? todayEntry
      ? `Compilato oggi • Media ${todayEntry.averageScore.toFixed(2)}/5`
      : 'Da compilare oggi'
    : todayEntry
    ? 'Compilato oggi'
    : 'Da compilare oggi';

  const previewTone: PreviewTone = isPersonalOperator
    ? todayEntry
      ? getWellnessScoreBand(todayEntry.averageScore)
      : 'neutral'
    : todayEntry
    ? 'emerald'
    : 'neutral';

  return (
    <AccordionCard
      title="Daily Wellness"
      subtitle={
        isPersonalOperator
          ? todayEntry
            ? 'Profilo Personale · Modificabile fino alle 23:59'
            : 'Profilo Personale · Compilazione giornaliera'
          : todayEntry
          ? 'Modificabile fino alle 23:59'
          : 'Compilazione giornaliera'
      }
      preview={previewText}
      previewTone={previewTone}
      open={isOpen}
      onOpenChange={setIsOpen}
      noPadding
    >
      <div className="px-4 py-2.5 border-b border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/40 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-[#8E8E93]">
          Oggi · {formatItalianDate(todayIso)} · Modificabile entro le 23:59
        </span>
        {isPersonalOperator && todayEntry && (
          <span
            className={`text-xs font-semibold tabular-nums ${getWellnessScoreTextClass(
              todayEntry.averageScore
            )}`}
          >
            Media: {todayEntry.averageScore.toFixed(2)} / 5
          </span>
        )}
      </div>

      <DailyWellnessFormBody
        sex={biometrics.sex}
        scores={scores}
        flags={flags}
        notes={notes}
        clientFacing={!isPersonalOperator}
        onSetScore={handleSetScore}
        onToggleFlag={handleToggleFlag}
        onChangeNotes={setNotes}
      />

      <div className="px-4 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {isPersonalOperator && onOpenWellnessAnalysis ? (
          <button
            type="button"
            onClick={onOpenWellnessAnalysis}
            className="text-xs font-medium text-emerald-800 dark:text-[#10B981] hover:opacity-80 inline-flex items-center gap-0.5 transition-opacity cursor-pointer"
          >
            <span>Storico e Safety Engine ({sortedHistory.length})</span>
            <ChevronRight strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={handleSaveDailyWellness}
          className="w-full sm:w-auto h-10 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
        >
          {savedToast ? (
            <>
              <Check strokeWidth={2} className="w-4 h-4" />
              <span>
                {savedToast === 'updated' ? 'Daily Wellness aggiornato' : 'Daily Wellness salvato'}
              </span>
            </>
          ) : (
            <span>
              {todayEntry ? 'Aggiorna Daily Wellness' : 'Salva Daily Wellness'}
            </span>
          )}
        </button>
      </div>
    </AccordionCard>
  );
}
