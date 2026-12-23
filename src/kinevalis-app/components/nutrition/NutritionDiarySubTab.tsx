import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Droplets,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AppRole, ClientProfile } from '../../types/anthropometry';
import type {
  ClientNutritionState,
  FoodItem,
  FoodLogEntry,
  FoodMacroCategory,
  MealType,
} from '../../types/nutrition';
import { ITALIAN_FOODS_DATABASE } from '../../data/foodsDatabase';
import { getTodayIsoDate } from '../../utils/calculations';
import {
  blockInvalidNumericKeyDown,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import {
  buildFoodLogEntry,
  cloneGuideItemToFoodLogEntry,
  computeDailyTotals,
  computeMealPlanGuideTotals,
  getEffectiveWaterTargetMl,
  getLatestClientBiometrics,
  hasMealPlanGuideContent,
  MEAL_SECTIONS,
  parseJournableInput,
  rescaleFoodLogEntryQuantity,
  searchFoods,
  shiftIsoDate,
  type ParsedJournableDraft,
} from '../../utils/nutrition';
import { AccordionCard } from '../ui/AccordionCard';
import { CustomSelect, type CustomSelectOption } from '../ui/CustomSelect';
import { CustomDatePicker } from '../CustomDatePicker';
import { CustomFoodModal } from './CustomFoodModal';

interface NutritionDiarySubTabProps {
  role: AppRole;
  client: ClientProfile;
  selectedDate: string;
  onChangeDate: (isoDate: string) => void;
  onUpdateNutrition: (updater: (prev: ClientNutritionState) => ClientNutritionState) => void;
}

export function NutritionDiarySubTab({
  role,
  client,
  selectedDate,
  onChangeDate,
  onUpdateNutrition,
}: NutritionDiarySubTabProps) {
  const isClient = role === 'client';
  const [activeMeal, setActiveMeal] = useState<MealType>('breakfast');
  const [quickText, setQuickText] = useState('');
  const [drafts, setDrafts] = useState<ParsedJournableDraft[]>([]);
  const [manualSearchOpen, setManualSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [macroFilter, setMacroFilter] = useState<'Tutti' | FoodMacroCategory>('Tutti');
  const [manualQuantities, setManualQuantities] = useState<Record<string, string>>({});
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [customWaterMl, setCustomWaterMl] = useState('');
  const [entryQtyDrafts, setEntryQtyDrafts] = useState<Record<string, string>>({});
  const [pendingGuideApply, setPendingGuideApply] = useState<
    { scope: 'all' } | { scope: 'meal'; meal: MealType } | null
  >(null);
  const [openClientMeals, setOpenClientMeals] = useState<
    Partial<Record<MealType, boolean>>
  >({});

  useEffect(() => {
    setOpenClientMeals({});
  }, [client.id, selectedDate]);

  const toggleClientMeal = (mealId: MealType) => {
    setOpenClientMeals((prev) => ({
      ...prev,
      [mealId]: !prev[mealId],
    }));
  };

  const quickInputRef = useRef<HTMLInputElement>(null);
  const todayIso = getTodayIsoDate();

  const fullCatalog = useMemo<FoodItem[]>(
    () => [...client.nutrition.customFoods, ...ITALIAN_FOODS_DATABASE],
    [client.nutrition.customFoods]
  );

  const catalogById = useMemo(() => {
    const map = new Map<string, FoodItem>();
    for (const f of fullCatalog) {
      map.set(f.id, f);
    }
    return map;
  }, [fullCatalog]);

  const biometrics = useMemo(() => getLatestClientBiometrics(client), [client]);
  const weightKg = biometrics.weightKg;
  const targets = client.nutrition.targetConfig;

  const currentLog = client.nutrition.dailyLogs[selectedDate];
  const totals = useMemo(() => computeDailyTotals(currentLog), [currentLog]);

  const populatedGuides = useMemo(
    () =>
      client.nutrition.mealPlanGuides.filter((g) => hasMealPlanGuideContent(g)),
    [client.nutrition.mealPlanGuides]
  );

  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(
    () => populatedGuides[0]?.id ?? null
  );

  useEffect(() => {
    setSelectedGuideId((prev) => {
      if (prev && populatedGuides.some((g) => g.id === prev)) return prev;
      return populatedGuides[0]?.id ?? null;
    });
    setPendingGuideApply(null);
  }, [client.id, populatedGuides]);

  const mealPlanGuide = useMemo(
    () =>
      populatedGuides.find((g) => g.id === selectedGuideId) ??
      populatedGuides[0] ??
      undefined,
    [populatedGuides, selectedGuideId]
  );

  const guideHasContent = populatedGuides.length > 0 && Boolean(mealPlanGuide);
  const guideTotals = useMemo(
    () => computeMealPlanGuideTotals(mealPlanGuide),
    [mealPlanGuide]
  );
  const guidePopulatedMealsCount = useMemo(() => {
    if (!mealPlanGuide) return 0;
    return MEAL_SECTIONS.filter((sec) => {
      const m = mealPlanGuide.meals[sec.id];
      return Boolean(m && m.items.length > 0);
    }).length;
  }, [mealPlanGuide]);

  const yesterdayIso = useMemo(() => shiftIsoDate(selectedDate, -1), [selectedDate]);
  const yesterdayMealEntries = useMemo(() => {
    const yLog = client.nutrition.dailyLogs[yesterdayIso];
    if (!yLog) return [];
    return yLog.entries.filter((e) => e.meal === activeMeal);
  }, [client.nutrition.dailyLogs, yesterdayIso, activeMeal]);

  const searchResults = useMemo(
    () => searchFoods(searchQuery, fullCatalog, fullCatalog.length, macroFilter),
    [searchQuery, fullCatalog, macroFilter]
  );

  const flashFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const appendEntriesToDate = (newEntries: FoodLogEntry[]) => {
    if (newEntries.length === 0) return;
    onUpdateNutrition((prev) => {
      const existing = prev.dailyLogs[selectedDate] ?? {
        date: selectedDate,
        entries: [],
        waterEntries: [],
      };
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [selectedDate]: {
            ...existing,
            entries: [...existing.entries, ...newEntries],
          },
        },
      };
    });
  };

  const handleAnalyzeJournable = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const parsed = parseJournableInput(quickText, fullCatalog);
    if (parsed.length === 0) return;
    setDrafts(parsed);
  };

  const handleUpdateDraftFood = (draftId: string, foodId: string) => {
    const chosen = fullCatalog.find((f) => f.id === foodId) ?? null;
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId
          ? {
              ...d,
              matchedFood: chosen,
              unit: chosen?.defaultUnit ?? d.unit,
            }
          : d
      )
    );
  };

  const handleUpdateDraftQty = (draftId: string, raw: string) => {
    const cleaned = sanitizeDecimalInput(raw, 5000);
    const num = Number(cleaned.replace(',', '.'));
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId
          ? {
              ...d,
              quantity: cleaned === '' || !Number.isFinite(num) ? 0 : num,
            }
          : d
      )
    );
  };

  const handleRemoveDraft = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  };

  const handleConfirmDrafts = () => {
    const validEntries: FoodLogEntry[] = [];
    for (const d of drafts) {
      if (d.matchedFood && d.quantity > 0) {
        validEntries.push(buildFoodLogEntry(d.matchedFood, d.quantity, activeMeal));
      }
    }
    if (validEntries.length === 0) return;
    appendEntriesToDate(validEntries);
    setDrafts([]);
    setQuickText('');
    const mealLabel = MEAL_SECTIONS.find((m) => m.id === activeMeal)?.label ?? 'pasto';
    flashFeedback(
      `${validEntries.length} ${validEntries.length === 1 ? 'alimento aggiunto' : 'alimenti aggiunti'} a ${mealLabel}.`
    );
  };

  const handleAddManualFood = (food: FoodItem) => {
    const rawQty = manualQuantities[food.id] ?? (food.pieceGrams ? String(food.pieceGrams) : '100');
    const qty = Number(rawQty.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) return;
    const entry = buildFoodLogEntry(food, qty, activeMeal);
    appendEntriesToDate([entry]);
    flashFeedback(`${food.name} (${qty} ${food.defaultUnit}) aggiunto.`);
  };

  const handleCopyMealFromYesterday = () => {
    if (yesterdayMealEntries.length === 0) {
      const mealLabel = MEAL_SECTIONS.find((m) => m.id === activeMeal)?.label ?? 'pasto';
      flashFeedback(`Nessun alimento registrato in ${mealLabel} ieri.`);
      return;
    }
    const cloned: FoodLogEntry[] = yesterdayMealEntries.map((item, idx) => ({
      ...item,
      id: `fl_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    }));
    appendEntriesToDate(cloned);
    const mealLabel = MEAL_SECTIONS.find((m) => m.id === activeMeal)?.label ?? 'pasto';
    flashFeedback(`${cloned.length} voci copiate da ieri in ${mealLabel}.`);
  };

  const handleDeleteEntry = (entryId: string) => {
    const existingEntries = currentLog?.entries ?? [];
    const targetEntry = existingEntries.find((e) => e.id === entryId);
    const remainingInMeal = targetEntry
      ? existingEntries.filter((e) => e.meal === targetEntry.meal && e.id !== entryId).length
      : -1;

    onUpdateNutrition((prev) => {
      const existing = prev.dailyLogs[selectedDate];
      if (!existing) return prev;
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [selectedDate]: {
            ...existing,
            entries: existing.entries.filter((e) => e.id !== entryId),
          },
        },
      };
    });
    setEntryQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
    if (targetEntry && remainingInMeal === 0) {
      setOpenClientMeals((prev) => {
        if (!prev[targetEntry.meal]) return prev;
        const next = { ...prev };
        delete next[targetEntry.meal];
        return next;
      });
    }
  };

  const handleEditEntryQty = (entryId: string, raw: string) => {
    const cleaned = sanitizeDecimalInput(raw, 5000);
    setEntryQtyDrafts((prev) => ({ ...prev, [entryId]: cleaned }));

    const parsed = Number(cleaned.replace(',', '.'));
    if (!cleaned || !Number.isFinite(parsed) || parsed <= 0) return;

    onUpdateNutrition((prev) => {
      const existing = prev.dailyLogs[selectedDate];
      if (!existing) return prev;
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [selectedDate]: {
            ...existing,
            entries: existing.entries.map((entry) =>
              entry.id === entryId
                ? rescaleFoodLogEntryQuantity(
                    entry,
                    parsed,
                    catalogById.get(entry.foodId)
                  )
                : entry
            ),
          },
        },
      };
    });
  };

  const handleBlurEntryQty = (entryId: string) => {
    setEntryQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
  };

  const executeApplyGuide = (
    target: { scope: 'all' } | { scope: 'meal'; meal: MealType },
    mode: 'append' | 'replace'
  ) => {
    if (!mealPlanGuide) return;

    const clonedEntries: FoodLogEntry[] = [];
    if (target.scope === 'all') {
      let salt = 0;
      for (const sec of MEAL_SECTIONS) {
        const meal = mealPlanGuide.meals[sec.id];
        if (!meal) continue;
        for (const item of meal.items) {
          clonedEntries.push(cloneGuideItemToFoodLogEntry(item, sec.id, salt++));
        }
      }
    } else {
      const meal = mealPlanGuide.meals[target.meal];
      if (meal) {
        meal.items.forEach((item, idx) => {
          clonedEntries.push(cloneGuideItemToFoodLogEntry(item, target.meal, idx));
        });
      }
    }

    if (clonedEntries.length === 0) {
      setPendingGuideApply(null);
      return;
    }

    // Strictly update dailyLogs[selectedDate]; NEVER mutate mealPlanGuide
    onUpdateNutrition((prev) => {
      const existing = prev.dailyLogs[selectedDate] ?? {
        date: selectedDate,
        entries: [],
        waterEntries: [],
      };
      let nextEntries: FoodLogEntry[];
      if (mode === 'replace') {
        if (target.scope === 'all') {
          nextEntries = clonedEntries;
        } else {
          nextEntries = [
            ...existing.entries.filter((e) => e.meal !== target.meal),
            ...clonedEntries,
          ];
        }
      } else {
        nextEntries = [...existing.entries, ...clonedEntries];
      }

      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [selectedDate]: {
            ...existing,
            entries: nextEntries,
          },
        },
      };
    });

    setPendingGuideApply(null);
    const guideLabel = mealPlanGuide.title.trim() || 'Scheda guida';
    if (target.scope === 'all') {
      flashFeedback(
        mode === 'replace'
          ? `"${guideLabel}" applicata (${clonedEntries.length} alimenti, diario sostituito).`
          : `"${guideLabel}" aggiunta al diario (${clonedEntries.length} alimenti).`
      );
    } else {
      const mealLabel =
        MEAL_SECTIONS.find((m) => m.id === target.meal)?.label ?? 'pasto';
      flashFeedback(
        mode === 'replace'
          ? `${mealLabel} da "${guideLabel}" applicato (pasto sostituito).`
          : `${mealLabel} da "${guideLabel}" aggiunto al diario.`
      );
    }
  };

  const handleRequestApplyGuide = (
    target: { scope: 'all' } | { scope: 'meal'; meal: MealType }
  ) => {
    const existingEntries = currentLog?.entries ?? [];
    const hasConflict =
      target.scope === 'all'
        ? existingEntries.length > 0
        : existingEntries.some((e) => e.meal === target.meal);

    if (hasConflict) {
      setPendingGuideApply(target);
    } else {
      executeApplyGuide(target, 'append');
    }
  };

  const handleSaveCustomFood = (food: FoodItem) => {
    onUpdateNutrition((prev) => ({
      ...prev,
      customFoods: [food, ...prev.customFoods],
    }));
    flashFeedback(`Alimento "${food.name}" salvato nel database cliente.`);
  };

  const handleAddWater = (amountMl: number) => {
    if (!(amountMl > 0)) return;
    const rounded = Math.round(amountMl);
    onUpdateNutrition((prev) => {
      const existing = prev.dailyLogs[selectedDate] ?? {
        date: selectedDate,
        entries: [],
        waterEntries: [],
      };
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [selectedDate]: {
            ...existing,
            waterEntries: [
              ...existing.waterEntries,
              {
                id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                amountMl: rounded,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        },
      };
    });
    flashFeedback(`+${rounded} ml di acqua aggiunti.`);
  };

  const handleUndoLastWater = () => {
    const entries = currentLog?.waterEntries ?? [];
    if (entries.length === 0) return;
    onUpdateNutrition((prev) => {
      const existing = prev.dailyLogs[selectedDate];
      if (!existing || existing.waterEntries.length === 0) return prev;
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [selectedDate]: {
            ...existing,
            waterEntries: existing.waterEntries.slice(0, -1),
          },
        },
      };
    });
  };

  const waterTargetMl = getEffectiveWaterTargetMl(targets, weightKg);
  const waterPct =
    waterTargetMl > 0 ? Math.min(100, Math.round((totals.waterMl / waterTargetMl) * 100)) : 0;
  const waterEntries = currentLog?.waterEntries ?? [];

  const kcalPct =
    targets.targetKcal > 0
      ? Math.min(100, Math.round((totals.kcal / targets.targetKcal) * 100))
      : 0;
  const kcalRemaining = targets.targetKcal - totals.kcal;

  const macroBars = [
    {
      label: 'Proteine',
      consumed: totals.protein,
      target: targets.targetProteinG,
      gPerKg: weightKg && weightKg > 0 ? totals.protein / weightKg : null,
    },
    {
      label: 'Carboidrati',
      consumed: totals.carbs,
      target: targets.targetCarbsG,
      gPerKg: weightKg && weightKg > 0 ? totals.carbs / weightKg : null,
    },
    {
      label: 'Grassi',
      consumed: totals.fat,
      target: targets.targetFatG,
      gPerKg: weightKg && weightKg > 0 ? totals.fat / weightKg : null,
    },
  ];

  const validDraftCount = drafts.filter((d) => d.matchedFood && d.quantity > 0).length;
  const activeMealLabel =
    MEAL_SECTIONS.find((m) => m.id === activeMeal)?.label ?? 'Colazione';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Date Selector Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
            aria-label="Giorno precedente"
            className="h-10 w-10 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none flex items-center justify-center text-slate-800 dark:text-white hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] transition-colors shrink-0 cursor-pointer"
          >
            <ChevronLeft strokeWidth={1.75} className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0 max-w-[230px]">
            <CustomDatePicker
              value={selectedDate}
              onChange={onChangeDate}
              disableFutureDates={isClient}
              ariaLabel="Data diario alimentare"
            />
          </div>

          <button
            type="button"
            disabled={isClient && selectedDate >= todayIso}
            onClick={() => {
              const nextDate = shiftIsoDate(selectedDate, 1);
              if (isClient && nextDate > todayIso) return;
              onChangeDate(nextDate);
            }}
            aria-label="Giorno successivo"
            className="h-10 w-10 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none flex items-center justify-center text-slate-800 dark:text-white hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
          >
            <ChevronRight strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        {selectedDate !== todayIso && (
          <button
            type="button"
            onClick={() => onChangeDate(todayIso)}
            className="h-10 px-3 rounded-[10px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-xs font-semibold text-emerald-800 dark:text-[#10B981] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] transition-colors whitespace-nowrap cursor-pointer"
          >
            Oggi
          </button>
        )}
      </div>

      {/* 2. Daily Caloric & Macro Summary Panel */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="p-4 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-[28px] font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                {totals.kcal.toLocaleString('it-IT')}
              </span>
              <span className="text-xs sm:text-sm tabular-nums text-slate-600 dark:text-[#8E8E93]">
                / {targets.targetKcal.toLocaleString('it-IT')} kcal
              </span>
            </div>
            <span
              className={`text-xs font-medium tabular-nums ${
                kcalRemaining >= 0
                  ? 'text-slate-600 dark:text-[#8E8E93]'
                  : 'text-red-700 dark:text-[#F87171]'
              }`}
            >
              {kcalRemaining >= 0
                ? `${kcalRemaining.toLocaleString('it-IT')} rimanenti`
                : `Oltre +${Math.abs(kcalRemaining).toLocaleString('it-IT')} kcal`}
            </span>
          </div>

          <div className="h-[3px] w-full bg-slate-200 dark:bg-[#222225] overflow-hidden rounded-full">
            <div
              className={`h-full transition-all duration-200 ${
                kcalRemaining < 0
                  ? 'bg-[#DC2626] dark:bg-[#F87171]'
                  : 'bg-[#059669] dark:bg-[#10B981]'
              }`}
              style={{ width: `${kcalPct}%` }}
            />
          </div>
        </div>

        {/* 3-Column Macro Strip */}
        <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-[#222225] border-t border-slate-200/90 dark:border-[#222225]">
          {macroBars.map((m) => {
            const pct =
              m.target > 0 ? Math.min(100, Math.round((m.consumed / m.target) * 100)) : 0;
            return (
              <div key={m.label} className="p-3 sm:p-3.5 space-y-1.5">
                <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                  {m.label}
                </div>
                <div className="text-xs sm:text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                  {m.consumed.toFixed(0)}
                  <span className="font-normal text-slate-600 dark:text-[#8E8E93]">
                    /{m.target}g
                  </span>
                </div>
                <div className="h-[2px] w-full bg-slate-200 dark:bg-[#222225] overflow-hidden">
                  <div
                    className="h-full bg-[#059669] dark:bg-[#10B981] transition-all duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="text-[10px] sm:text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                  {m.gPerKg !== null ? `${m.gPerKg.toFixed(2)} g/kg` : `${pct}%`}
                </div>
              </div>
            );
          })}
        </div>

        {/* Fibre & Grassi Saturi Row */}
        <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
          <div>
            Fibre:{' '}
            <span className="font-semibold text-slate-800 dark:text-white">
              {totals.fiber.toFixed(1)} g
            </span>{' '}
            / {targets.targetFiberG} g
          </div>
          <div>
            Grassi saturi:{' '}
            <span
              className={`font-semibold ${
                totals.saturatedFat > targets.targetSaturatedFatMaxG
                  ? 'text-red-700 dark:text-[#F87171]'
                  : 'text-slate-800 dark:text-white'
              }`}
            >
              {totals.saturatedFat.toFixed(1)} g
            </span>{' '}
            / max {targets.targetSaturatedFatMaxG} g (&lt;10%)
          </div>
        </div>
      </section>

      {/* 2b. Client View Hydration Quick Card */}
      {isClient && (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Droplets
                strokeWidth={1.75}
                className="w-4 h-4 text-emerald-800 dark:text-[#10B981] shrink-0"
              />
              <span className="text-[13px] font-semibold text-slate-800 dark:text-white">
                Idratazione
              </span>
            </div>
            <div className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white">
              {totals.waterMl.toLocaleString('it-IT')}
              <span className="font-normal text-slate-600 dark:text-[#8E8E93]">
                {' '}
                / {waterTargetMl.toLocaleString('it-IT')} ml
              </span>
            </div>
          </div>

          <div className="h-[3px] w-full bg-slate-200 dark:bg-[#222225] overflow-hidden rounded-full">
            <div
              className="h-full bg-[#059669] dark:bg-[#10B981] transition-all duration-200"
              style={{ width: `${waterPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddWater(250)}
              className="h-9 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] text-[12px] font-semibold tabular-nums text-slate-800 dark:text-white transition-colors cursor-pointer"
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(500)}
              className="h-9 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] hover:bg-slate-200/80 dark:hover:bg-[#2C2C2E] text-[12px] font-semibold tabular-nums text-slate-800 dark:text-white transition-colors cursor-pointer"
            >
              +500 ml
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const ml = Number(customWaterMl);
                if (Number.isFinite(ml) && ml > 0) {
                  handleAddWater(ml);
                  setCustomWaterMl('');
                }
              }}
              className="flex items-center gap-1.5 flex-1 min-w-[130px] max-w-[190px]"
            >
              <input
                type="text"
                inputMode="numeric"
                value={customWaterMl}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) =>
                  setCustomWaterMl(sanitizeIntegerInput(e.target.value, 5000, customWaterMl))
                }
                placeholder="Altro (ml)"
                aria-label="Quantità acqua personalizzata in ml"
                className="w-full h-9 px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-[12px] tabular-nums text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
              <button
                type="submit"
                disabled={!customWaterMl || Number(customWaterMl) <= 0}
                aria-label="Aggiungi acqua"
                className="h-9 px-2.5 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] disabled:opacity-40 text-white dark:text-[#000000] text-[12px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                +
              </button>
            </form>

            {waterEntries.length > 0 && (
              <button
                type="button"
                onClick={handleUndoLastWater}
                aria-label="Annulla ultima aggiunta acqua"
                title="Annulla ultima aggiunta"
                className="h-9 px-2.5 rounded-[10px] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer ml-auto"
              >
                <RotateCcw strokeWidth={1.75} className="w-3.5 h-3.5" />
                <span>Annulla</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* 2c. Client View Schede di alimentazione guida (Read-Only Reference + Flexible Apply) */}
      {isClient && (
        <AccordionCard
          title={
            populatedGuides.length > 1
              ? 'Schede di alimentazione guida'
              : 'Scheda di alimentazione guida'
          }
          subtitle={
            populatedGuides.length > 1
              ? `${populatedGuides.length} schede del professionista · Scegli quale applicare al diario`
              : guideHasContent
              ? 'Riferimento del professionista · Applicabile al diario senza vincoli'
              : 'Indicazioni del professionista sui 5 pasti'
          }
          preview={
            !guideHasContent
              ? 'Non impostata'
              : populatedGuides.length > 1
              ? `${populatedGuides.length} schede · ${guideTotals.kcal.toLocaleString('it-IT')} kcal`
              : `${guideTotals.kcal.toLocaleString('it-IT')} kcal · ${guidePopulatedMealsCount} ${
                  guidePopulatedMealsCount === 1 ? 'pasto' : 'pasti'
                }`
          }
          previewTone={guideHasContent ? 'emerald' : 'neutral'}
          noPadding
        >
          {!guideHasContent || !mealPlanGuide ? (
            <div className="p-4 text-xs leading-relaxed text-slate-600 dark:text-[#8E8E93]">
              Nessuna scheda guida ancora impostata dal professionista. Puoi registrare
              liberamente gli alimenti nel tuo diario giornaliero.
            </div>
          ) : (
            <div>
              {/* Multi-Guide Selector Strip when Operator has created 2+ populated plans */}
              {populatedGuides.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Seleziona scheda guida da consultare"
                  className="px-4 py-2.5 border-b border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center gap-1.5"
                >
                  {populatedGuides.map((g) => {
                    const active = g.id === mealPlanGuide.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedGuideId(g.id);
                          setPendingGuideApply(null);
                        }}
                        className={`h-8 px-3 rounded-[8px] border text-xs transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-[#059669] dark:border-[#10B981] bg-[#059669]/10 dark:bg-[#10B981]/15 text-slate-800 dark:text-white font-semibold'
                            : 'border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/60 text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
                        }`}
                      >
                        {g.title}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Guide Totals Summary + Full-Day Apply Action */}
              <div className="px-4 py-3.5 bg-slate-100/75 dark:bg-[#1C1C1E]/50 border-b border-slate-200/90 dark:border-[#222225] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-800 dark:text-white leading-snug break-words">
                      {mealPlanGuide.title}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-emerald-800 dark:text-[#10B981] shrink-0">
                      {guideTotals.kcal.toLocaleString('it-IT')} kcal
                    </span>
                  </div>
                  <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5 leading-relaxed">
                    C {guideTotals.carbs.toFixed(0)}g · P {guideTotals.protein.toFixed(0)}g · G{' '}
                    {guideTotals.fat.toFixed(0)}g
                  </div>
                </div>

                {guidePopulatedMealsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleRequestApplyGuide({ scope: 'all' })}
                    className="w-full sm:w-auto min-h-9 py-2 px-3.5 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold inline-flex items-center justify-center gap-1.5 leading-snug text-center transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                    <span>
                      {selectedDate === todayIso
                        ? populatedGuides.length > 1
                          ? `Applica "${mealPlanGuide.title}" a oggi`
                          : 'Applica scheda guida a oggi'
                        : populatedGuides.length > 1
                        ? `Applica "${mealPlanGuide.title}"`
                        : 'Applica scheda alla data'}
                    </span>
                  </button>
                )}
              </div>

              {/* Inline Conflict Choice when Diary/Meal Already Has Entries */}
              {pendingGuideApply && (
                <div className="px-4 py-3 border-b border-[#059669]/35 dark:border-[#10B981]/35 bg-[#059669]/5 dark:bg-[#10B981]/10 space-y-2.5">
                  <p className="text-xs font-medium text-slate-800 dark:text-white leading-snug">
                    {pendingGuideApply.scope === 'all'
                      ? 'Ci sono già alimenti registrati nel diario di questa giornata. Come vuoi procedere?'
                      : `Ci sono già alimenti registrati in ${
                          MEAL_SECTIONS.find((m) => m.id === pendingGuideApply.meal)?.label ??
                          'questo pasto'
                        }. Come vuoi procedere?`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => executeApplyGuide(pendingGuideApply, 'append')}
                      className="h-8 px-3 rounded-[8px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Aggiungi agli alimenti presenti
                    </button>
                    <button
                      type="button"
                      onClick={() => executeApplyGuide(pendingGuideApply, 'replace')}
                      className="h-8 px-3 rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-slate-800 dark:text-white hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Sostituisci
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingGuideApply(null)}
                      className="h-8 px-2.5 rounded-[8px] text-xs font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              )}

              {/* Guide Meal List */}
              <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
                {MEAL_SECTIONS.map((sec) => {
                  const meal = mealPlanGuide.meals[sec.id];
                  if (!meal || (meal.items.length === 0 && !meal.notes.trim())) {
                    return null;
                  }
                  const mealKcal = meal.items.reduce((acc, i) => acc + i.kcal, 0);
                  const mealC = meal.items.reduce((acc, i) => acc + i.carbs, 0);
                  const mealP = meal.items.reduce((acc, i) => acc + i.protein, 0);
                  const mealF = meal.items.reduce((acc, i) => acc + i.fat, 0);

                  return (
                    <div key={sec.id} className="px-4 py-3.5 space-y-2.5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-sm font-semibold text-slate-800 dark:text-white leading-snug">
                              {sec.label}
                            </span>
                            {meal.items.length > 0 && (
                              <span className="text-xs font-semibold tabular-nums text-emerald-800 dark:text-[#10B981]">
                                {mealKcal} kcal
                              </span>
                            )}
                          </div>
                          {meal.items.length > 0 && (
                            <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                              C {mealC.toFixed(1)}g · P {mealP.toFixed(1)}g · G {mealF.toFixed(1)}g
                            </div>
                          )}
                        </div>

                        {meal.items.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleRequestApplyGuide({ scope: 'meal', meal: sec.id })
                            }
                            className="self-start sm:self-center h-8 px-3 rounded-[8px] border border-[#059669]/35 dark:border-[#10B981]/35 text-xs font-semibold text-emerald-800 dark:text-[#10B981] hover:bg-[#059669]/10 dark:hover:bg-[#10B981]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Applica pasto
                          </button>
                        )}
                      </div>

                      {meal.items.length > 0 && (
                        <ul className="space-y-1.5">
                          {meal.items.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-baseline justify-between gap-2.5 text-xs text-slate-800 dark:text-[#E5E5EA]"
                            >
                              <span className="min-w-0 flex-1 leading-snug break-words">
                                {item.foodName}{' '}
                                <span className="text-slate-600 dark:text-[#8E8E93] tabular-nums">
                                  ({item.quantity} {item.unit})
                                </span>
                              </span>
                              <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-[#8E8E93] shrink-0">
                                {item.kcal} kcal
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {meal.notes.trim() && (
                        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#8E8E93] pt-1 border-t border-slate-200/70 dark:border-[#222225]">
                          Nota: {meal.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] text-[11px] text-slate-600 dark:text-[#8E8E93]">
                Dopo l’applicazione puoi modificare liberamente grammature o alimenti nel diario di
                oggi senza alterare la scheda guida.
              </div>
            </div>
          )}
        </AccordionCard>
      )}

      {/* 3. Barra Rapida stile Journable + Azioni Rapide */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="p-3.5 sm:p-4 space-y-3">
          {/* 5-Meal Selector */}
          <div className="grid grid-cols-5 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]">
            {MEAL_SECTIONS.map((meal) => {
              const isSelected = activeMeal === meal.id;
              return (
                <button
                  key={meal.id}
                  type="button"
                  onClick={() => setActiveMeal(meal.id)}
                  className={`h-8 sm:h-9 px-1 rounded-[8px] text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{meal.shortLabel}</span>
                  <span className="hidden sm:inline">{meal.label}</span>
                </button>
              );
            })}
          </div>

          {/* Journable Natural-Language Input */}
          <form onSubmit={handleAnalyzeJournable} className="flex items-center gap-2">
            <input
              ref={quickInputRef}
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Es. 80g avena, 200ml latte, 30g whey"
              aria-label="Inserimento rapido alimenti"
              className="flex-1 min-w-0 h-11 px-3.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
            />
            <button
              type="submit"
              disabled={!quickText.trim()}
              className="h-11 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] disabled:opacity-40 text-white dark:text-[#000000] text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              Analizza
            </button>
          </form>

          {/* Secondary Utility Actions */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-0.5 text-xs">
            <button
              type="button"
              onClick={() => setManualSearchOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                manualSearchOpen
                  ? 'text-emerald-800 dark:text-[#10B981]'
                  : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Search strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>Cerca nel database</span>
            </button>

            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Plus strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>Nuovo alimento</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMealFromYesterday}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Copy strokeWidth={1.75} className="w-3.5 h-3.5" />
              <span>
                Copia {activeMealLabel.toLowerCase()} da ieri
                {yesterdayMealEntries.length > 0 ? ` (${yesterdayMealEntries.length})` : ''}
              </span>
            </button>
          </div>

          {feedbackMsg && (
            <div className="text-xs font-medium text-emerald-800 dark:text-[#10B981] flex items-center gap-1.5">
              <Check strokeWidth={2} className="w-3.5 h-3.5 shrink-0" />
              <span>{feedbackMsg}</span>
            </div>
          )}
        </div>

        {/* Editable Quick Preview for Journable Parsed Items */}
        {drafts.length > 0 && (
          <div className="border-t border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/50">
            <div className="px-4 py-2.5 border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-white">
                Anteprima rapida · {activeMealLabel}
              </span>
              <button
                type="button"
                onClick={() => setDrafts([])}
                className="text-xs text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Annulla
              </button>
            </div>

            <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
              {drafts.map((draft) => {
                const factor = draft.quantity / 100;
                const estKcal = draft.matchedFood
                  ? Math.round(draft.matchedFood.kcal * factor)
                  : 0;
                const estP = draft.matchedFood
                  ? (draft.matchedFood.protein * factor).toFixed(1)
                  : '0';
                const estC = draft.matchedFood
                  ? (draft.matchedFood.carbs * factor).toFixed(1)
                  : '0';
                const estF = draft.matchedFood
                  ? (draft.matchedFood.fat * factor).toFixed(1)
                  : '0';

                return (
                  <div
                    key={draft.draftId}
                    className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <CustomSelect
                        value={draft.matchedFood?.id ?? ''}
                        onChange={(foodId) =>
                          handleUpdateDraftFood(draft.draftId, foodId)
                        }
                        ariaLabel={`Alimento per ${draft.rawText}`}
                        size="sm"
                        tone={draft.matchedFood ? 'default' : 'error'}
                        placeholder={`Non riconosciuto (“${draft.queryText}”) — seleziona alimento`}
                        options={[
                          ...draft.candidates.map<CustomSelectOption>((c) => ({
                            value: c.id,
                            label: c.name,
                            group: 'Abbinamenti suggeriti',
                          })),
                          ...fullCatalog.map<CustomSelectOption>((f) => ({
                            value: f.id,
                            label: `${f.name} (${f.kcal} kcal/100${f.defaultUnit})`,
                            group: 'Tutti gli alimenti',
                          })),
                        ]}
                      />

                      <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                        {draft.matchedFood
                          ? `${estKcal} kcal · P ${estP}g · C ${estC}g · G ${estF}g`
                          : `Testo: "${draft.rawText}"`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={draft.quantity === 0 ? '' : String(draft.quantity)}
                          onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                          onChange={(e) =>
                            handleUpdateDraftQty(draft.draftId, e.target.value)
                          }
                          aria-label="Quantità"
                          className="w-20 h-9 px-2.5 text-right rounded-[8px] bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                        />
                        <span className="text-xs text-slate-600 dark:text-[#8E8E93] w-5">
                          {draft.unit}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraft(draft.draftId)}
                        aria-label="Rimuovi voce dall'anteprima"
                        className="h-9 w-9 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                      >
                        <X strokeWidth={1.75} className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 border-t border-slate-200/90 dark:border-[#222225] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleConfirmDrafts}
                disabled={validDraftCount === 0}
                className="h-10 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] disabled:opacity-40 text-white dark:text-[#000000] text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Aggiungi {validDraftCount} {validDraftCount === 1 ? 'voce' : 'voci'} a{' '}
                {activeMealLabel}
              </button>
            </div>
          </div>
        )}

        {/* Inline Manual Database Search */}
        {manualSearchOpen && (
          <div className="border-t border-slate-200/90 dark:border-[#222225]">
            <div className="p-3.5 border-b border-slate-200/90 dark:border-[#222225] space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    strokeWidth={1.75}
                    className="w-4 h-4 text-slate-600 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Cerca tra ${fullCatalog.length} alimenti italiani...`}
                    className="w-full h-10 pl-9 pr-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setManualSearchOpen(false)}
                  aria-label="Chiudi ricerca database"
                  className="h-10 w-10 rounded-[10px] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X strokeWidth={1.75} className="w-4 h-4" />
                </button>
              </div>

              {/* Macro Category Filter Bar */}
              <div
                role="tablist"
                aria-label="Filtra alimenti per macronutriente prevalente"
                className="grid grid-cols-4 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]"
              >
                {(['Tutti', 'Carboidrati', 'Proteine', 'Grassi'] as const).map((cat) => {
                  const isActive = macroFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setMacroFilter(cat)}
                      className={`h-8 rounded-[8px] text-[11px] sm:text-xs transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-[#2C2C2E] text-emerald-800 dark:text-[#10B981] font-semibold'
                          : 'text-slate-600 dark:text-[#8E8E93] font-medium hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/80 dark:divide-[#222225]">
              {searchResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
                  Nessun alimento trovato. Puoi aggiungerlo da “Nuovo alimento”.
                </div>
              ) : (
                searchResults.map((food) => {
                  const qtyVal =
                    manualQuantities[food.id] ??
                    (food.pieceGrams ? String(food.pieceGrams) : '100');
                  return (
                    <div
                      key={food.id}
                      className="px-4 py-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                          {food.name}
                          {food.isCustom && (
                            <span className="ml-1.5 text-[10px] text-emerald-800 dark:text-[#10B981]">
                              · Personale
                            </span>
                          )}
                        </div>
                        <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                          {food.kcal} kcal · P {food.protein} · C {food.carbs} · G {food.fat}{' '}
                          (100{food.defaultUnit}) · {food.macroCategory}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={qtyVal}
                          onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                          onChange={(e) =>
                            setManualQuantities((prev) => ({
                              ...prev,
                              [food.id]: sanitizeDecimalInput(e.target.value, 5000, qtyVal),
                            }))
                          }
                          aria-label={`Quantità per ${food.name}`}
                          className="w-16 h-9 px-2 text-right rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                        />
                        <span className="text-[11px] text-slate-600 dark:text-[#8E8E93] w-4">
                          {food.defaultUnit}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddManualFood(food)}
                          aria-label={`Aggiungi ${food.name}`}
                          className="h-9 px-2.5 rounded-[8px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold cursor-pointer"
                        >
                          <Plus strokeWidth={2} className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </section>

      {/* 4. 5 Meal Sections — Client View: compact Accordions (closed by default, no duplicate Add); Operator View: full list */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden divide-y divide-slate-200/80 dark:divide-[#222225]">
        {MEAL_SECTIONS.map((meal) => {
          const items = (currentLog?.entries ?? []).filter((e) => e.meal === meal.id);
          const mealKcal = items.reduce((acc, e) => acc + e.kcal, 0);
          const mealP = items.reduce((acc, e) => acc + e.protein, 0);
          const mealC = items.reduce((acc, e) => acc + e.carbs, 0);
          const mealF = items.reduce((acc, e) => acc + e.fat, 0);

          const renderMealItemsList = () => (
            <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
              {items.map((entry) => {
                const qtyText =
                  entryQtyDrafts[entry.id] !== undefined
                    ? entryQtyDrafts[entry.id]
                    : String(entry.quantity);
                return (
                  <div
                    key={entry.id}
                    className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                        {entry.foodName}
                      </div>
                      <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                        P {entry.protein.toFixed(1)}g · C {entry.carbs.toFixed(1)}g · G{' '}
                        {entry.fat.toFixed(1)}g
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={qtyText}
                          onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                          onChange={(e) => handleEditEntryQty(entry.id, e.target.value)}
                          onBlur={() => handleBlurEntryQty(entry.id)}
                          aria-label={`Modifica quantità per ${entry.foodName}`}
                          className="w-16 h-8 px-2 text-right rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                        />
                        <span className="text-[11px] text-slate-600 dark:text-[#8E8E93] w-4">
                          {entry.unit}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-[13px] font-semibold tabular-nums text-slate-800 dark:text-white min-w-[54px] text-right">
                          {entry.kcal} kcal
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          aria-label={`Elimina ${entry.foodName}`}
                          className="h-8 w-8 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
                        >
                          <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );

          if (isClient) {
            // Empty meal in Client View: compact quiet single row, no Add button, no expandable body
            if (items.length === 0) {
              return (
                <div
                  key={meal.id}
                  className="px-4 py-3 flex items-center justify-between gap-2"
                >
                  <h3 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
                    {meal.label}
                  </h3>
                  <span className="text-xs text-slate-600 dark:text-[#8E8E93]">
                    Nessun alimento
                  </span>
                </div>
              );
            }

            const isMealOpen = Boolean(openClientMeals[meal.id]);

            return (
              <div key={meal.id}>
                <button
                  type="button"
                  onClick={() => toggleClientMeal(meal.id)}
                  aria-expanded={isMealOpen}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isMealOpen
                      ? 'bg-slate-100/75 dark:bg-[#1C1C1E]/60'
                      : 'hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/40'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
                        {meal.label}
                      </h3>
                      <span className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
                        {items.length} {items.length === 1 ? 'alimento' : 'alimenti'}
                      </span>
                    </div>
                    <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                      P {mealP.toFixed(1)}g · C {mealC.toFixed(1)}g · G {mealF.toFixed(1)}g
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-[13px] font-semibold tabular-nums text-emerald-800 dark:text-[#10B981]">
                      {mealKcal.toLocaleString('it-IT')} kcal
                    </span>
                    <ChevronDown
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className={`w-4 h-4 text-slate-600 dark:text-[#8E8E93] transition-transform duration-150 ${
                        isMealOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {isMealOpen && (
                  <div className="border-t border-slate-200/90 dark:border-[#222225]">
                    {renderMealItemsList()}
                  </div>
                )}
              </div>
            );
          }

          // Operator View: unchanged full meal sections
          return (
            <div key={meal.id}>
              <div className="px-4 py-3 bg-slate-100/75 dark:bg-[#1C1C1E]/40 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-semibold tracking-tight text-slate-800 dark:text-white">
                      {meal.label}
                    </h3>
                    <span className="text-xs font-semibold tabular-nums text-slate-800 dark:text-white">
                      {mealKcal} kcal
                    </span>
                  </div>
                  {items.length > 0 && (
                    <div className="text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93] mt-0.5">
                      P {mealP.toFixed(1)}g · C {mealC.toFixed(1)}g · G {mealF.toFixed(1)}g
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveMeal(meal.id);
                    quickInputRef.current?.focus();
                  }}
                  aria-label={`Aggiungi a ${meal.label}`}
                  className="h-9 px-2.5 rounded-[8px] text-xs font-medium text-emerald-800 dark:text-[#10B981] hover:bg-[#059669]/10 dark:hover:bg-[#10B981]/10 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus strokeWidth={2} className="w-3.5 h-3.5" />
                  <span>Aggiungi</span>
                </button>
              </div>

              {items.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-600 dark:text-[#8E8E93]">
                  Nessun alimento registrato.
                </div>
              ) : (
                renderMealItemsList()
              )}
            </div>
          );
        })}
      </section>

      <CustomFoodModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSave={handleSaveCustomFood}
      />
    </div>
  );
}
