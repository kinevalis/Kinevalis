import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogOut } from 'lucide-react';
import type { ClientProfile } from '../types/anthropometry';
import type {
  ClientNutritionState,
  WeeklyWellnessEntry,
  WeeklyWellnessFlags,
  WeeklyWellnessScores,
} from '../types/nutrition';
import { formatItalianDate, getTodayIsoDate } from '../utils/calculations';
import { computeWellnessAverage } from '../utils/energyManagement';
import { getLatestClientBiometrics } from '../utils/nutrition';
import { getClientFullName } from '../utils/storage';
import {
  computeClientEaSnapshot,
  DailyWellnessFormBody,
  INITIAL_WELLNESS_FLAGS,
  INITIAL_WELLNESS_SCORES,
  type RequiredWellnessScoreKey,
} from './DailyWellnessAccordion';

interface DailyWellnessGateModalProps {
  activeClient: ClientProfile;
  todayIso: string;
  onLogout: () => void;
  onUpdateNutrition: (updater: (prev: ClientNutritionState) => ClientNutritionState) => void;
}

export function DailyWellnessGateModal({
  activeClient,
  todayIso,
  onLogout,
  onUpdateNutrition,
}: DailyWellnessGateModalProps) {
  const biometrics = useMemo(() => getLatestClientBiometrics(activeClient), [activeClient]);
  const [scores, setScores] = useState<WeeklyWellnessScores>({ ...INITIAL_WELLNESS_SCORES });
  const [flags, setFlags] = useState<WeeklyWellnessFlags>({ ...INITIAL_WELLNESS_FLAGS });
  const [notes, setNotes] = useState('');

  // Reset draft whenever active client or local calendar day changes
  useEffect(() => {
    setScores({ ...INITIAL_WELLNESS_SCORES });
    setFlags({ ...INITIAL_WELLNESS_FLAGS });
    setNotes('');
  }, [activeClient.id, todayIso]);

  // Lock background page scroll and block Escape dismissal while mandatory gate is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', blockEscape, true);
    };
  }, []);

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

  const handleConfirmSave = () => {
    const liveTodayIso = getTodayIsoDate();
    const cleanFlags: WeeklyWellnessFlags = {
      menstrualChanges: biometrics.sex === 'F' ? flags.menstrualChanges : false,
      persistentFatigue: flags.persistentFatigue,
      restrictiveEating: flags.restrictiveEating,
    };

    const entry: WeeklyWellnessEntry = {
      id: `dw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: liveTodayIso,
      createdAt: new Date().toISOString(),
      scores: { ...scores },
      averageScore: computeWellnessAverage(scores),
      flags: cleanFlags,
      eaSnapshot: computeClientEaSnapshot(activeClient, liveTodayIso),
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
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-wellness-gate-title"
      className="fixed inset-0 z-[100] bg-black/75 dark:bg-black/85 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none flex flex-col overflow-hidden shadow-2xl">
        {/* Mandatory Client Gate Header (No close, no skip, no client switcher; discreet Operator PIN link only) */}
        <div className="px-4 py-4 border-b border-slate-200/90 dark:border-[#222225] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2
                id="daily-wellness-gate-title"
                className="text-lg sm:text-xl font-semibold tracking-tight text-slate-800 dark:text-white leading-snug"
              >
                Daily Wellness
              </h2>
              <div className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] tabular-nums leading-relaxed mt-0.5 break-words">
                {getClientFullName(activeClient)} · {formatItalianDate(todayIso)}
              </div>
              <div className="text-xs font-medium text-emerald-800 dark:text-[#10B981] leading-relaxed mt-1">
                Compilazione giornaliera obbligatoria · Modificabile fino alle 23:59
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pt-1"
            >
              <LogOut strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
              <span>Esci</span>
            </button>
          </div>
        </div>

        {/* Scrollable Questionnaire Body (Zero numeric averages, zero clinical/Safety Engine exposure) */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="px-4 py-2.5 border-b border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/40">
            <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93]">
              Scala 1–5 · Indica come ti senti oggi prima di iniziare
            </span>
          </div>

          <DailyWellnessFormBody
            sex={biometrics.sex}
            scores={scores}
            flags={flags}
            notes={notes}
            clientFacing
            onSetScore={handleSetScore}
            onToggleFlag={handleToggleFlag}
            onChangeNotes={setNotes}
          />
        </div>

        {/* Sticky Primary Save Footer */}
        <div className="px-4 py-3 border-t border-slate-200/90 dark:border-[#222225] bg-white dark:bg-[#111113] shrink-0">
          <button
            type="button"
            onClick={handleConfirmSave}
            className="w-full h-11 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-sm font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            Salva Daily Wellness e continua
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
