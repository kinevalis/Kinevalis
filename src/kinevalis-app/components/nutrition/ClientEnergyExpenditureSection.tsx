import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { FactorialActivityEntry, LafLevel } from '../../types/nutrition';
import {
  blockInvalidNumericKeyDown,
  sanitizeDecimalInput,
} from '../../utils/numericInput';
import {
  DEFAULT_FACTORIAL_ACTIVITIES,
  FACTORIAL_ACTIVITIES,
  LAF_OPTIONS,
  type FactorialActivityCategory,
} from '../../utils/nutrition';
import { AccordionCard } from '../ui/AccordionCard';

interface ClientEnergyExpenditureSectionProps {
  mode: 'gate' | 'accordion';
  clientId: string;
  lafLevel: LafLevel;
  activities: FactorialActivityEntry[];
  isCompleted: boolean;
  onSave: (nextActivities: FactorialActivityEntry[], nextLafLevel: LafLevel) => void;
}

interface DraftActivityRow {
  activityId: string;
  hoursText: string;
}

function buildInitialDraftRows(
  activities: FactorialActivityEntry[],
  isCompleted: boolean
): DraftActivityRow[] {
  const validPositive = activities.filter(
    (a) =>
      a.hours > 0 && FACTORIAL_ACTIVITIES.some((def) => def.id === a.activityId)
  );

  if (isCompleted && validPositive.length > 0) {
    return validPositive.map((a) => ({
      activityId: a.activityId,
      hoursText: String(Number(a.hours.toFixed(2))),
    }));
  }

  // First-time guided screen: pre-list standard daily base activities with empty hours
  return DEFAULT_FACTORIAL_ACTIVITIES.map((a) => ({
    activityId: a.activityId,
    hoursText: '',
  }));
}

function parseHoursText(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || cleaned === '.') return 0;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Number(parsed.toFixed(2));
}

function formatHoursIt(value: number): string {
  const rounded = Number(value.toFixed(2));
  return rounded.toLocaleString('it-IT', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

/**
 * Client-only Dispendio Energetico editor (habitual activity level + 24-hour typical day).
 * Strictly excludes all calories (kcal), BMR/MB, DET/TDEE, numeric LAF multipliers,
 * IEI/PAR/MET coefficients, percentages, and technical formulas from both logic and DOM.
 */
export function ClientEnergyExpenditureSection({
  mode,
  clientId,
  lafLevel,
  activities,
  isCompleted,
  onSave,
}: ClientEnergyExpenditureSectionProps) {
  const [selectedLaf, setSelectedLaf] = useState<LafLevel | null>(() =>
    isCompleted ? lafLevel : null
  );
  const [lafAccordionOpen, setLafAccordionOpen] = useState(false);
  const [rows, setRows] = useState<DraftActivityRow[]>(() =>
    buildInitialDraftRows(activities, isCompleted)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    'Tutte' | FactorialActivityCategory
  >('Tutte');
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync LAF independently so immediate LAF updates never reset unsaved 24h activity edits
  useEffect(() => {
    setSelectedLaf(isCompleted ? lafLevel : null);
  }, [clientId, isCompleted, lafLevel]);

  // Collapse nested LAF accordion when switching client
  useEffect(() => {
    setLafAccordionOpen(false);
  }, [clientId]);

  // Sync 24h draft when switching client or after saved activity list changes externally
  const savedActivitiesSignature = useMemo(
    () =>
      `${clientId}|${isCompleted ? '1' : '0'}|${activities
        .map((a) => `${a.activityId}:${a.hours}`)
        .join(',')}`,
    [clientId, isCompleted, activities]
  );

  useEffect(() => {
    setRows(buildInitialDraftRows(activities, isCompleted));
    setPickerOpen(false);
    setSearchQuery('');
    setCategoryFilter('Tutte');
  }, [savedActivitiesSignature]);

  const totalHours = useMemo(() => {
    const sum = rows.reduce((acc, r) => acc + parseHoursText(r.hoursText), 0);
    return Number(sum.toFixed(2));
  }, [rows]);

  const positiveRowCount = useMemo(
    () => rows.filter((r) => parseHoursText(r.hoursText) > 0).length,
    [rows]
  );

  const missingHours = Number(Math.max(0, 24 - totalHours).toFixed(2));
  const excessHours = Number(Math.max(0, totalHours - 24).toFixed(2));
  const isExact24h = Math.abs(totalHours - 24) < 0.01 && positiveRowCount > 0;
  const isFormValid = selectedLaf !== null && isExact24h;

  const isDirty = useMemo(() => {
    if (selectedLaf !== lafLevel) return true;
    const currentEntries = rows
      .map((r) => ({
        activityId: r.activityId,
        hours: parseHoursText(r.hoursText),
      }))
      .filter((e) => e.hours > 0);
    const savedEntries = activities.filter((a) => a.hours > 0);
    if (currentEntries.length !== savedEntries.length) return true;
    return currentEntries.some(
      (entry, idx) =>
        entry.activityId !== savedEntries[idx]?.activityId ||
        Math.abs(entry.hours - (savedEntries[idx]?.hours ?? -1)) >= 0.01
    );
  }, [rows, activities, selectedLaf, lafLevel]);

  const filteredCatalog = useMemo(() => {
    const usedIds = new Set(rows.map((r) => r.activityId));
    const q = searchQuery.trim().toLowerCase();
    return FACTORIAL_ACTIVITIES.filter((def) => {
      if (usedIds.has(def.id)) return false;
      if (categoryFilter !== 'Tutte' && def.category !== categoryFilter) {
        return false;
      }
      if (q && !def.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, searchQuery, categoryFilter]);

  const handleSelectLaf = (level: LafLevel) => {
    setSelectedLaf(level);
    if (mode === 'accordion') {
      if (level !== lafLevel) {
        const persistedActivities = activities.filter((a) => a.hours > 0);
        onSave(persistedActivities.length > 0 ? persistedActivities : activities, level);
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 2400);
      }
      setLafAccordionOpen(false);
    } else {
      setSavedNotice(false);
    }
  };

  const handleHoursChange = (activityId: string, raw: string) => {
    const sanitized = sanitizeDecimalInput(raw, 24);
    setSavedNotice(false);
    setRows((prev) =>
      prev.map((row) =>
        row.activityId === activityId ? { ...row, hoursText: sanitized } : row
      )
    );
  };

  const handleRemoveRow = (activityId: string) => {
    setSavedNotice(false);
    setRows((prev) => prev.filter((row) => row.activityId !== activityId));
  };

  const handleAddActivity = (activityId: string) => {
    setSavedNotice(false);
    setRows((prev) => {
      if (prev.some((r) => r.activityId === activityId)) return prev;
      return [...prev, { activityId, hoursText: '' }];
    });
  };

  const handleFillRemainingWithRest = () => {
    if (missingHours <= 0) return;
    setSavedNotice(false);
    setRows((prev) => {
      const hasSeduto = prev.some((r) => r.activityId === 'seduto');
      if (hasSeduto) {
        return prev.map((row) => {
          if (row.activityId !== 'seduto') return row;
          const nextHours = Number(
            (parseHoursText(row.hoursText) + missingHours).toFixed(2)
          );
          return { ...row, hoursText: String(nextHours) };
        });
      }
      return [...prev, { activityId: 'seduto', hoursText: String(missingHours) }];
    });
  };

  const handleResetDraft = () => {
    setSavedNotice(false);
    setSelectedLaf(isCompleted ? lafLevel : null);
    setRows(buildInitialDraftRows(activities, isCompleted));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || !selectedLaf) return;

    const cleaned: FactorialActivityEntry[] = rows
      .map((r) => ({
        activityId: r.activityId,
        hours: parseHoursText(r.hoursText),
      }))
      .filter((entry) => entry.hours > 0);

    if (cleaned.length === 0) return;

    onSave(cleaned, selectedLaf);
    if (mode === 'accordion') {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    }
  };

  const savedTotalHours = useMemo(() => {
    const sum = activities.reduce((acc, a) => acc + (a.hours > 0 ? a.hours : 0), 0);
    return Number(sum.toFixed(2));
  }, [activities]);

  const savedLafLabel = useMemo(
    () => LAF_OPTIONS.find((opt) => opt.id === lafLevel)?.label ?? 'Leggermente attivo',
    [lafLevel]
  );

  const activeLafLabel = useMemo(
    () =>
      LAF_OPTIONS.find((opt) => opt.id === (selectedLaf ?? lafLevel))?.label ??
      savedLafLabel,
    [selectedLaf, lafLevel, savedLafLabel]
  );

  const lafRadioGroup = (
    <div
      role="radiogroup"
      aria-label="Livello di attività fisica abituale"
      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
    >
      {LAF_OPTIONS.map((opt) => {
        const active = selectedLaf === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => handleSelectLaf(opt.id)}
            className={`p-3 rounded-[10px] border text-left flex items-start justify-between gap-2.5 transition-colors cursor-pointer ${
              active
                ? 'border-[#059669] dark:border-[#10B981] bg-[#059669]/5 dark:bg-[#10B981]/10'
                : 'border-slate-200/90 dark:border-[#222225] bg-white dark:bg-[#111113] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/60'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-800 dark:text-white leading-snug">
                {opt.label}
              </div>
              <div className="text-xs leading-relaxed text-slate-600 dark:text-[#8E8E93] mt-1">
                {opt.description}
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`h-5 w-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                active
                  ? 'border-[#059669] dark:border-[#10B981] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#000000]'
                  : 'border-slate-300 dark:border-[#3A3A3C]'
              }`}
            >
              {active && <Check strokeWidth={2.5} className="w-3 h-3" />}
            </span>
          </button>
        );
      })}
    </div>
  );

  const editorBody = (
    <form onSubmit={handleSubmit} noValidate>
      {/* 1. Habitual Physical Activity Level (LAF) — Zero numeric multipliers, zero calories */}
      {mode === 'accordion' ? (
        <div className="p-3.5 sm:p-4 border-b border-slate-200/90 dark:border-[#222225]">
          <div className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
            <button
              type="button"
              onClick={() => setLafAccordionOpen((prev) => !prev)}
              aria-expanded={lafAccordionOpen}
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
            >
              <span className="min-w-0 flex-1 text-[13px] sm:text-sm leading-snug tracking-tight text-slate-800 dark:text-white">
                <span className="font-semibold">Livello di attività abituale: </span>
                <span className="font-semibold text-emerald-800 dark:text-[#10B981]">
                  {activeLafLabel}
                </span>
              </span>
              <ChevronDown
                strokeWidth={1.75}
                aria-hidden="true"
                className={`w-4 h-4 text-slate-600 dark:text-[#8E8E93] shrink-0 transition-transform duration-150 ${
                  lafAccordionOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {lafAccordionOpen && (
              <div className="p-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5">
                <p className="text-[11px] text-slate-600 dark:text-[#8E8E93]">
                  Seleziona il profilo che descrive meglio il tuo stile di vita settimanale
                </p>
                {lafRadioGroup}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-4 border-b border-slate-200/90 dark:border-[#222225] space-y-2.5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-white leading-snug">
                Livello di attività abituale
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                Seleziona il profilo che descrive meglio il tuo stile di vita settimanale
              </p>
            </div>
            {selectedLaf === null && (
              <span className="text-xs font-medium text-slate-600 dark:text-[#8E8E93] shrink-0">
                Obbligatorio
              </span>
            )}
          </div>

          {lafRadioGroup}
        </div>
      )}

      {/* 2. Neutral 24-hour Counter & Quick Helper Bar */}
      <div className="px-4 py-3 bg-slate-100/75 dark:bg-[#1C1C1E]/60 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
          <span className="text-slate-600 dark:text-[#8E8E93]">Ore totali:</span>
          <span
            className={`font-semibold ${
              isExact24h
                ? 'text-emerald-800 dark:text-[#10B981]'
                : excessHours > 0
                ? 'text-red-700 dark:text-[#EF4444]'
                : 'text-slate-800 dark:text-white'
            }`}
          >
            {formatHoursIt(totalHours)} / 24 h
          </span>
          {missingHours > 0 && (
            <span className="text-slate-600 dark:text-[#8E8E93]">
              · Mancano {formatHoursIt(missingHours)} h
            </span>
          )}
          {excessHours > 0 && (
            <span className="font-medium text-red-700 dark:text-[#EF4444]">
              · Eccedenza +{formatHoursIt(excessHours)} h
            </span>
          )}
          {isExact24h && (
            <span className="font-medium text-emerald-800 dark:text-[#10B981]">
              · Giornata completa
            </span>
          )}
        </div>

        {missingHours > 0 && (
          <button
            type="button"
            onClick={handleFillRemainingWithRest}
            className="text-xs font-medium text-emerald-800 dark:text-[#10B981] hover:underline cursor-pointer whitespace-nowrap"
          >
            Completa a 24 h (Seduto / Riposo)
          </button>
        )}
      </div>

      {/* Activity Rows (Activity Name + Category + Hours ONLY) */}
      {rows.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
          Nessuna attività in elenco. Aggiungi le attività della tua giornata tipo dal pulsante
          qui sotto.
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
          {rows.map((row) => {
            const def = FACTORIAL_ACTIVITIES.find((a) => a.id === row.activityId);
            if (!def) return null;
            return (
              <div
                key={row.activityId}
                className="px-4 py-3 flex items-start sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                    {def.label}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-[#8E8E93] mt-0.5">
                    {def.category}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={row.hoursText}
                      placeholder="0"
                      onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                      onChange={(e) => handleHoursChange(row.activityId, e.target.value)}
                      aria-label={`Ore per ${def.label}`}
                      className="w-16 h-10 px-2.5 text-right rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#059669] dark:focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 text-sm font-semibold tabular-nums text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                    />
                    <span className="text-xs text-slate-600 dark:text-[#8E8E93] w-3">h</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(row.activityId)}
                    aria-label={`Rimuovi ${def.label}`}
                    className="h-10 w-10 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
                  >
                    <Trash2 strokeWidth={1.75} className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expandable Activity Catalog Picker (Zero Multipliers / Zero Calories) */}
      <div className="border-t border-slate-200/90 dark:border-[#222225]">
        <button
          type="button"
          onClick={() => setPickerOpen((prev) => !prev)}
          aria-expanded={pickerOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/50 transition-colors cursor-pointer"
        >
          <span className="text-xs font-semibold text-emerald-800 dark:text-[#10B981] inline-flex items-center gap-1.5">
            <Plus strokeWidth={2} className="w-3.5 h-3.5" />
            <span>Aggiungi attività (Quotidiane o Sport)</span>
          </span>
          {pickerOpen ? (
            <ChevronUp
              strokeWidth={1.75}
              className="w-4 h-4 text-slate-600 dark:text-[#8E8E93]"
            />
          ) : (
            <ChevronDown
              strokeWidth={1.75}
              className="w-4 h-4 text-slate-600 dark:text-[#8E8E93]"
            />
          )}
        </button>

        {pickerOpen && (
          <div className="px-4 pb-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search
                  strokeWidth={1.75}
                  className="w-3.5 h-3.5 text-slate-600 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca attività quotidiana o sport..."
                  className="w-full h-10 pl-8 pr-3 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs sm:text-[13px] text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[9px] bg-slate-100/90 dark:bg-[#1C1C1E] shrink-0">
                {(['Tutte', 'Quotidiane', 'Sport'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`h-9 px-2.5 rounded-[7px] text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-[10px] border border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225]">
              {filteredCatalog.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
                  Nessuna attività disponibile con questo filtro.
                </div>
              ) : (
                filteredCatalog.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => handleAddActivity(def.id)}
                    className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                        {def.label}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-[#8E8E93] mt-0.5">
                        {def.category}
                      </div>
                    </div>
                    <Plus
                      strokeWidth={2}
                      className="w-4 h-4 text-emerald-800 dark:text-[#10B981] shrink-0"
                    />
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Validation & Save CTA */}
      <div className="p-4 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5 bg-white dark:bg-[#111113]">
        {!isFormValid && (
          <p className="text-[12px] leading-snug text-slate-600 dark:text-[#8E8E93]">
            {selectedLaf === null && !isExact24h ? (
              <>
                Seleziona il tuo livello di attività abituale e completa esattamente le{' '}
                <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
                  24 ore
                </span>{' '}
                della giornata tipo.
              </>
            ) : selectedLaf === null ? (
              <>Seleziona il tuo livello di attività abituale per procedere.</>
            ) : excessHours > 0 ? (
              <span className="text-red-700 dark:text-[#EF4444] font-medium">
                Hai superato le 24 ore di {formatHoursIt(excessHours)} h. Riduci una o più
                attività per raggiungere esattamente 24 ore.
              </span>
            ) : (
              <>
                Distribuisci ancora{' '}
                <span className="font-semibold tabular-nums text-slate-800 dark:text-white">
                  {formatHoursIt(missingHours)} h
                </span>{' '}
                per completare le 24 ore della tua giornata tipo.
              </>
            )}
          </p>
        )}

        {savedNotice && mode === 'accordion' && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-[#10B981]"
          >
            <Check strokeWidth={2} className="w-3.5 h-3.5" />
            <span>Dispendio energetico aggiornato</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={!isFormValid || (mode === 'accordion' && !isDirty)}
            className="flex-1 min-w-[200px] h-11 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] disabled:opacity-40 text-white dark:text-[#000000] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Check strokeWidth={2} className="w-4 h-4" />
            <span>
              {mode === 'gate'
                ? 'Salva e apri Diario alimentare'
                : 'Salva modifiche'}
            </span>
          </button>

          {mode === 'accordion' && isDirty && (
            <button
              type="button"
              onClick={handleResetDraft}
              className="h-11 px-3.5 rounded-[10px] bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-xs font-medium text-slate-800 dark:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>Annulla</span>
            </button>
          )}
        </div>
      </div>
    </form>
  );

  if (mode === 'accordion') {
    return (
      <AccordionCard
        title="Dispendio Energetico"
        subtitle="Livello di attività abituale e giornata tipo (24 h)"
        preview={`${savedLafLabel} · ${formatHoursIt(savedTotalHours)} / 24 h`}
        previewTone="emerald"
        defaultOpen={false}
        noPadding
      >
        {editorBody}
      </AccordionCard>
    );
  }

  // One-time mandatory guided screen on first access to Diario alimentare (no Skip button)
  return (
    <section
      aria-labelledby="client-energy-gate-title"
      className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200/90 dark:border-[#222225] space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-[8px] bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-emerald-800 dark:text-[#10B981] shrink-0">
            <Clock strokeWidth={1.75} className="w-4 h-4" />
          </div>
          <h2
            id="client-energy-gate-title"
            className="text-lg sm:text-xl font-semibold tracking-tight text-slate-800 dark:text-white leading-snug"
          >
            Dispendio Energetico
          </h2>
        </div>

        <div className="space-y-1.5 text-[12px] sm:text-[13px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
          <p>
            Prima di accedere al tuo Diario alimentare, seleziona il tuo{' '}
            <span className="font-medium text-slate-800 dark:text-white">
              livello di attività abituale
            </span>{' '}
            e descrivi una sola volta la tua{' '}
            <span className="font-medium text-slate-800 dark:text-white">
              giornata tipo generica
            </span>{' '}
            (non riferita solo a oggi). Potrai aggiornare questi dati in seguito se cambierà il
            tuo stile di vita.
          </p>
          <p>
            Compila tutte le attività senza tralasciare nulla: includi sonno, lavoro o studio,
            spostamenti, attività domestiche, tempo libero e attività fisica fino a coprire
            tutte le{' '}
            <span className="font-medium text-slate-800 dark:text-white">
              24 ore della giornata
            </span>
            .
          </p>
        </div>
      </div>

      {editorBody}
    </section>
  );
}
