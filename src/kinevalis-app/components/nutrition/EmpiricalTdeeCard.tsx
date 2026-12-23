import React from 'react';
import { AlertTriangle, Check, Circle, Clock } from 'lucide-react';
import type { EmpiricalWindowDays } from '../../types/nutrition';
import type { EmpiricalTdeeResult } from '../../utils/empiricalTdee';

interface EmpiricalTdeeCardProps {
  result: EmpiricalTdeeResult;
  windowDays: EmpiricalWindowDays;
  theoreticalDetLabel: 'LAF' | 'Fattoriale 24h' | null;
  isEmpiricalActive: boolean;
  onChangeWindow: (windowDays: EmpiricalWindowDays) => void;
  onApplyAsActiveDet: () => void;
  onSwitchToTheoretical: (mode: 'laf' | 'factorial') => void;
}

function formatSignedKgIt(deltaKg: number): string {
  const absFormatted = Math.abs(deltaKg).toLocaleString('it-IT', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (deltaKg > 0.04) return `+${absFormatted} kg`;
  if (deltaKg < -0.04) return `−${absFormatted} kg`;
  return `0,0 kg`;
}

function formatComparisonVsTheoretical(
  deltaKcal: number | null,
  label: 'LAF' | 'Fattoriale 24h' | null
): string | null {
  if (deltaKcal === null || !label) return null;
  if (deltaKcal === 0) return `Allineato vs ${label}`;
  const sign = deltaKcal > 0 ? '+' : '−';
  return `${sign}${Math.abs(deltaKcal).toLocaleString('it-IT')} kcal vs ${label}`;
}

/**
 * Operator-only Empirical TDEE Calibration card (Step 2 — Dispendio Energetico).
 * Never rendered in Client View.
 */
export function EmpiricalTdeeCard({
  result,
  windowDays,
  theoreticalDetLabel,
  isEmpiricalActive,
  onChangeWindow,
  onApplyAsActiveDet,
  onSwitchToTheoretical,
}: EmpiricalTdeeCardProps) {
  const comparisonText = formatComparisonVsTheoretical(
    result.deltaVsTheoreticalKcal,
    theoreticalDetLabel
  );

  const weightChecklistSummary = result.hasEnoughWeights
    ? `${result.weightCount} pesate · ${result.deltaDays} gg`
    : result.weightCount < 2
    ? `${result.weightCount}/2`
    : `${result.weightCount} pesate · ${result.deltaDays}/14 gg`;

  const diaryChecklistSummary = result.hasEnoughAdherence
    ? `${result.validDiaryDays}/${result.expectedDiaryDays} (${result.adherencePct}%)`
    : `${result.validDiaryDays}/${result.expectedDiaryDays} (min. 70%)`;

  return (
    <div className="p-4 border-t border-slate-200/90 dark:border-[#222225]">
      <div className="rounded-[10px] border border-slate-200/90 dark:border-[#222225] bg-white dark:bg-[#111113] overflow-hidden">
        {/* Header: Title + Reliability Micro-Badge + 14 gg / 28 gg Toggle */}
        <div className="px-3.5 py-2.5 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-slate-800 dark:text-white">
              Calibrazione Empirica (TDEE reale)
            </span>
            {result.isValid && result.reliabilityLabel && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
                  result.reliability === 'high'
                    ? 'text-emerald-800 dark:text-[#10B981] bg-[#059669]/10 dark:bg-[#10B981]/15 border-[#059669]/30 dark:border-[#10B981]/30'
                    : 'text-amber-800 dark:text-[#FBBF24] bg-[#F59E0B]/10 border-[#F59E0B]/30'
                }`}
              >
                {result.reliabilityLabel}
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Finestra temporale calibrazione empirica"
            className="flex items-center gap-0.5 p-0.5 rounded-[8px] bg-slate-200 dark:bg-[#222225] shrink-0"
          >
            {([14, 28] as EmpiricalWindowDays[]).map((days) => {
              const active = windowDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => onChangeWindow(days)}
                  className={`h-7 px-2.5 rounded-[6px] text-[11px] tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#111113] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  {days} gg
                </button>
              );
            })}
          </div>
        </div>

        {/* Body: Waiting Checklist OR 3 Micro-Metrics + Action */}
        <div className="p-3.5 space-y-3">
          {!result.isValid || result.empiricalTdeeKcal === null ? (
            <div className="space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#8E8E93]">
                <Clock strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Dati insufficienti nella finestra di {windowDays} giorni per stimare il TDEE
                  reale in modo affidabile.
                </span>
              </div>

              <div className="rounded-[8px] border border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/40">
                <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {result.hasEnoughWeights ? (
                      <Check
                        strokeWidth={2.25}
                        className="w-3.5 h-3.5 text-emerald-800 dark:text-[#10B981] shrink-0"
                      />
                    ) : (
                      <Circle
                        strokeWidth={1.75}
                        className="w-3.5 h-3.5 text-slate-500 shrink-0"
                      />
                    )}
                    <span className="text-slate-800 dark:text-white truncate">
                      Pesate su almeno 14 giorni
                    </span>
                  </div>
                  <span
                    className={`font-semibold tabular-nums shrink-0 ${
                      result.hasEnoughWeights
                        ? 'text-emerald-800 dark:text-[#10B981]'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {weightChecklistSummary}
                  </span>
                </div>

                <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {result.hasEnoughAdherence ? (
                      <Check
                        strokeWidth={2.25}
                        className="w-3.5 h-3.5 text-emerald-800 dark:text-[#10B981] shrink-0"
                      />
                    ) : (
                      <Circle
                        strokeWidth={1.75}
                        className="w-3.5 h-3.5 text-slate-500 shrink-0"
                      />
                    )}
                    <span className="text-slate-800 dark:text-white truncate">
                      Giorni diario validi
                    </span>
                  </div>
                  <span
                    className={`font-semibold tabular-nums shrink-0 ${
                      result.hasEnoughAdherence
                        ? 'text-emerald-800 dark:text-[#10B981]'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {diaryChecklistSummary}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* 3 Micro-Metrics in a Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-[#222225] rounded-[8px] border border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/40">
                <div className="p-2.5 min-w-0">
                  <div className="text-[10px] font-medium text-slate-600 dark:text-[#8E8E93]">
                    Media Diario
                  </div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                    {result.averageIntakeKcal?.toLocaleString('it-IT')}{' '}
                    <span className="text-[11px] font-normal text-slate-600 dark:text-[#8E8E93]">
                      kcal/die
                    </span>
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                    {result.validDiaryDays}/{result.expectedDiaryDays} gg ({result.adherencePct}%)
                  </div>
                </div>

                <div className="p-2.5 min-w-0">
                  <div className="text-[10px] font-medium text-slate-600 dark:text-[#8E8E93]">
                    Variazione Peso
                  </div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                    {result.weightDeltaKg !== null ? formatSignedKgIt(result.weightDeltaKg) : '—'}
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                    in {result.deltaDays} gg
                    {result.initialWeightKg !== null && result.finalWeightKg !== null
                      ? ` (${result.initialWeightKg.toFixed(1).replace('.', ',')} → ${result.finalWeightKg
                          .toFixed(1)
                          .replace('.', ',')})`
                      : ''}
                  </div>
                </div>

                <div className="p-2.5 min-w-0">
                  <div className="text-[10px] font-medium text-slate-600 dark:text-[#8E8E93]">
                    TDEE Empirico
                  </div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-800 dark:text-[#10B981]">
                    {result.empiricalTdeeKcal.toLocaleString('it-IT')}{' '}
                    <span className="text-[11px] font-normal text-slate-600 dark:text-[#8E8E93]">
                      kcal/die
                    </span>
                  </div>
                  <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5 truncate">
                    {comparisonText ?? `Calibrato su ${result.deltaDays} gg`}
                  </div>
                </div>
              </div>

              {/* Amber Methodological Warning (below BMR or > ±30% vs theoretical DET) */}
              {result.hasHighDeviationWarning && result.deviationWarningMessage && (
                <div className="p-2.5 rounded-[8px] bg-[#F59E0B]/10 border border-[#F59E0B]/40 flex items-start gap-2 text-[11px] leading-relaxed font-medium text-amber-800 dark:text-[#FBBF24]">
                  <AlertTriangle strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{result.deviationWarningMessage}</span>
                </div>
              )}

              {/* Action Row: Apply as Active DET OR 1-tap Return to Theoretical */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {isEmpiricalActive ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-[#10B981]">
                      <Check strokeWidth={2.25} className="w-3.5 h-3.5" />
                      <span>Attivo come DET (Step 2)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSwitchToTheoretical('laf')}
                        className="h-8 px-2.5 rounded-[8px] border border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[11px] font-medium text-slate-800 dark:text-white transition-colors cursor-pointer"
                      >
                        Torna a LAF
                      </button>
                      <button
                        type="button"
                        onClick={() => onSwitchToTheoretical('factorial')}
                        className="h-8 px-2.5 rounded-[8px] border border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-[11px] font-medium text-slate-800 dark:text-white transition-colors cursor-pointer"
                      >
                        Torna a Fattoriale 24h
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onApplyAsActiveDet}
                    className="h-9 px-3.5 rounded-[9px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check strokeWidth={2} className="w-3.5 h-3.5" />
                    <span>Applica come DET attivo</span>
                  </button>
                )}
              </div>
            </>
          )}

          {/* Discreet Methodology Footnote */}
          <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] pt-2 border-t border-slate-200/90 dark:border-[#222225]">
            Stima basata su 7700 kcal/kg; esclude giorni con diario &lt; 500 kcal
          </p>
        </div>
      </div>
    </div>
  );
}
