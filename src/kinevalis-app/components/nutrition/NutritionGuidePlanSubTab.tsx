import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Save, Search, Trash2, X } from 'lucide-react';
import type { ClientProfile } from '../../types/anthropometry';
import type {
  ClientNutritionState,
  FoodItem,
  FoodMacroCategory,
  MealPlanGuideEntry,
  MealType,
} from '../../types/nutrition';
import { ITALIAN_FOODS_DATABASE } from '../../data/foodsDatabase';
import { formatItalianDate } from '../../utils/calculations';
import {
  blockInvalidNumericKeyDown,
  sanitizeDecimalInput,
} from '../../utils/numericInput';
import {
  buildMealPlanGuideItem,
  computeMealPlanGuideTotals,
  createEmptyMealPlanGuideEntry,
  hasMealPlanGuideContent,
  MEAL_SECTIONS,
  rescaleGuideItemQuantity,
  searchFoods,
} from '../../utils/nutrition';
import { AccordionCard } from '../ui/AccordionCard';
import { CustomFoodModal } from './CustomFoodModal';

interface NutritionGuidePlanSubTabProps {
  client: ClientProfile;
  onUpdateNutrition: (updater: (prev: ClientNutritionState) => ClientNutritionState) => void;
}

function cloneGuideEntry(guide: MealPlanGuideEntry): MealPlanGuideEntry {
  const base = createEmptyMealPlanGuideEntry(guide.title, guide.id);
  for (const sec of MEAL_SECTIONS) {
    const src = guide.meals[sec.id];
    if (src) {
      base.meals[sec.id] = {
        items: src.items.map((item) => ({ ...item })),
        notes: src.notes ?? '',
      };
    }
  }
  base.updatedAt = guide.updatedAt;
  return base;
}

function cleanGuideForSave(entry: MealPlanGuideEntry, fallbackIndex: number): MealPlanGuideEntry {
  const cleaned = cloneGuideEntry(entry);
  cleaned.title = cleaned.title.trim() || `Scheda guida ${fallbackIndex}`;
  for (const sec of MEAL_SECTIONS) {
    cleaned.meals[sec.id].notes = cleaned.meals[sec.id].notes.trim();
  }
  cleaned.updatedAt = new Date().toISOString();
  return cleaned;
}

function formatSignedDelta(diff: number, unit: string): string {
  const rounded = Math.round(diff);
  if (rounded === 0) return 'In target';
  return `${rounded > 0 ? '+' : ''}${rounded} ${unit}`;
}

export function NutritionGuidePlanSubTab({
  client,
  onUpdateNutrition,
}: NutritionGuidePlanSubTabProps) {
  const guides = client.nutrition.mealPlanGuides;

  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(
    () => guides[0]?.id ?? null
  );
  const [draft, setDraft] = useState<MealPlanGuideEntry | null>(() =>
    guides[0] ? cloneGuideEntry(guides[0]) : null
  );
  const [isDirty, setIsDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'clear' | 'delete' | null>(null);

  // Per-meal inline search state
  const [openSearchMeal, setOpenSearchMeal] = useState<MealType | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [macroFilter, setMacroFilter] = useState<'Tutti' | FoodMacroCategory>('Tutti');
  const [addQuantities, setAddQuantities] = useState<Record<string, string>>({});
  const [itemQtyDrafts, setItemQtyDrafts] = useState<Record<string, string>>({});
  const [customModalOpen, setCustomModalOpen] = useState(false);

  // Sync selection & draft when switching active client
  useEffect(() => {
    const first = client.nutrition.mealPlanGuides[0] ?? null;
    setSelectedGuideId(first?.id ?? null);
    setDraft(first ? cloneGuideEntry(first) : null);
    setIsDirty(false);
    setSavedNotice(null);
    setConfirmAction(null);
    setOpenSearchMeal(null);
    setSearchQuery('');
    setMacroFilter('Tutti');
    setItemQtyDrafts({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id]);

  // Guard if selectedGuideId was removed externally
  useEffect(() => {
    if (selectedGuideId && !guides.some((g) => g.id === selectedGuideId)) {
      const next = guides[0] ?? null;
      setSelectedGuideId(next?.id ?? null);
      setDraft(next ? cloneGuideEntry(next) : null);
      setIsDirty(false);
      setConfirmAction(null);
    } else if (!selectedGuideId && guides.length > 0) {
      setSelectedGuideId(guides[0].id);
      setDraft(cloneGuideEntry(guides[0]));
      setIsDirty(false);
    }
  }, [guides, selectedGuideId]);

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

  const searchResults = useMemo(
    () => searchFoods(searchQuery, fullCatalog, 60, macroFilter),
    [searchQuery, fullCatalog, macroFilter]
  );

  const targets = client.nutrition.targetConfig;
  const totals = useMemo(() => computeMealPlanGuideTotals(draft ?? undefined), [draft]);
  const hasContent = useMemo(() => hasMealPlanGuideContent(draft ?? undefined), [draft]);

  const kcalDiff = totals.kcal - targets.targetKcal;
  const kcalPct =
    targets.targetKcal > 0
      ? Math.min(100, Math.round((totals.kcal / targets.targetKcal) * 100))
      : 0;

  const macroComparisons = [
    {
      label: 'Carboidrati',
      planned: totals.carbs,
      target: targets.targetCarbsG,
    },
    {
      label: 'Proteine',
      planned: totals.protein,
      target: targets.targetProteinG,
    },
    {
      label: 'Grassi',
      planned: totals.fat,
      target: targets.targetFatG,
    },
  ];

  const markDirty = () => {
    setIsDirty(true);
    setSavedNotice(null);
    setConfirmAction(null);
  };

  const commitDraftToStore = (entryToSave: MealPlanGuideEntry): MealPlanGuideEntry => {
    const idx = Math.max(
      1,
      guides.findIndex((g) => g.id === entryToSave.id) + 1
    );
    const cleaned = cleanGuideForSave(entryToSave, idx);
    onUpdateNutrition((prev) => {
      const exists = prev.mealPlanGuides.some((g) => g.id === cleaned.id);
      return {
        ...prev,
        mealPlanGuides: exists
          ? prev.mealPlanGuides.map((g) => (g.id === cleaned.id ? cleaned : g))
          : [...prev.mealPlanGuides, cleaned],
      };
    });
    return cleaned;
  };

  const handleSelectGuide = (guideId: string) => {
    if (guideId === selectedGuideId) return;
    if (draft && isDirty) {
      commitDraftToStore(draft);
    }
    const target = guides.find((g) => g.id === guideId);
    if (!target) return;
    setSelectedGuideId(target.id);
    setDraft(cloneGuideEntry(target));
    setIsDirty(false);
    setSavedNotice(null);
    setConfirmAction(null);
    setOpenSearchMeal(null);
    setItemQtyDrafts({});
  };

  const handleCreateNewGuide = () => {
    const committedPrev = draft && isDirty ? cleanGuideForSave(draft, 1) : null;
    const nextNumber = guides.length + 1;
    const newEntry = createEmptyMealPlanGuideEntry(`Scheda guida ${nextNumber}`);
    newEntry.updatedAt = new Date().toISOString();

    onUpdateNutrition((prev) => {
      const baseList = committedPrev
        ? prev.mealPlanGuides.map((g) => (g.id === committedPrev.id ? committedPrev : g))
        : prev.mealPlanGuides;
      return {
        ...prev,
        mealPlanGuides: [...baseList, newEntry],
      };
    });

    setSelectedGuideId(newEntry.id);
    setDraft(cloneGuideEntry(newEntry));
    setIsDirty(false);
    setConfirmAction(null);
    setOpenSearchMeal(null);
    setItemQtyDrafts({});
    setSavedNotice(`Nuova scheda "${newEntry.title}" creata.`);
  };

  const handleTitleChange = (title: string) => {
    setDraft((prev) => (prev ? { ...prev, title } : prev));
    markDirty();
  };

  const handleAddFoodToMeal = (meal: MealType, food: FoodItem) => {
    if (!draft) return;
    const key = `${meal}_${food.id}`;
    const rawQty = addQuantities[key] ?? (food.pieceGrams ? String(food.pieceGrams) : '100');
    const qty = Number(rawQty.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) return;

    const newItem = buildMealPlanGuideItem(food, qty);
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            meals: {
              ...prev.meals,
              [meal]: {
                ...prev.meals[meal],
                items: [...prev.meals[meal].items, newItem],
              },
            },
          }
        : prev
    );
    markDirty();
  };

  const handleEditItemQty = (meal: MealType, itemId: string, raw: string) => {
    const cleaned = sanitizeDecimalInput(raw, 5000);
    setItemQtyDrafts((prev) => ({ ...prev, [itemId]: cleaned }));

    const parsed = Number(cleaned.replace(',', '.'));
    if (!cleaned || !Number.isFinite(parsed) || parsed <= 0) return;

    setDraft((prev) => {
      if (!prev) return prev;
      const mealData = prev.meals[meal];
      return {
        ...prev,
        meals: {
          ...prev.meals,
          [meal]: {
            ...mealData,
            items: mealData.items.map((item) =>
              item.id === itemId
                ? rescaleGuideItemQuantity(item, parsed, catalogById.get(item.foodId))
                : item
            ),
          },
        },
      };
    });
    markDirty();
  };

  const handleBlurItemQty = (meal: MealType, itemId: string) => {
    if (!draft) return;
    const item = draft.meals[meal].items.find((i) => i.id === itemId);
    if (!item) return;
    setItemQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  const handleRemoveItem = (meal: MealType, itemId: string) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            meals: {
              ...prev.meals,
              [meal]: {
                ...prev.meals[meal],
                items: prev.meals[meal].items.filter((i) => i.id !== itemId),
              },
            },
          }
        : prev
    );
    setItemQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    markDirty();
  };

  const handleUpdateMealNotes = (meal: MealType, notes: string) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            meals: {
              ...prev.meals,
              [meal]: {
                ...prev.meals[meal],
                notes,
              },
            },
          }
        : prev
    );
    markDirty();
  };

  const handleSaveGuide = () => {
    if (!draft) return;
    const cleaned = commitDraftToStore(draft);
    setDraft(cleaned);
    setIsDirty(false);
    setConfirmAction(null);
    setSavedNotice(`Scheda "${cleaned.title}" salvata per il cliente.`);
  };

  const handleClearGuide = () => {
    if (!draft) return;
    const cleared = createEmptyMealPlanGuideEntry(draft.title, draft.id);
    cleared.updatedAt = new Date().toISOString();
    onUpdateNutrition((prev) => ({
      ...prev,
      mealPlanGuides: prev.mealPlanGuides.map((g) => (g.id === cleared.id ? cleared : g)),
    }));
    setDraft(cleared);
    setItemQtyDrafts({});
    setIsDirty(false);
    setConfirmAction(null);
    setSavedNotice(`Pasti della scheda "${cleared.title}" svuotati.`);
  };

  const handleDeleteGuide = () => {
    if (!draft) return;
    const deletedTitle = draft.title;
    const deletedId = draft.id;
    const remaining = guides.filter((g) => g.id !== deletedId);
    onUpdateNutrition((prev) => ({
      ...prev,
      mealPlanGuides: prev.mealPlanGuides.filter((g) => g.id !== deletedId),
    }));
    const next = remaining[0] ?? null;
    setSelectedGuideId(next?.id ?? null);
    setDraft(next ? cloneGuideEntry(next) : null);
    setItemQtyDrafts({});
    setIsDirty(false);
    setConfirmAction(null);
    setOpenSearchMeal(null);
    setSavedNotice(`Scheda "${deletedTitle}" eliminata.`);
  };

  const handleSaveCustomFood = (food: FoodItem) => {
    onUpdateNutrition((prev) => ({
      ...prev,
      customFoods: [food, ...prev.customFoods],
    }));
  };

  const savedDateLabel = draft?.updatedAt
    ? formatItalianDate(draft.updatedAt.slice(0, 10))
    : null;

  return (
    <div className="space-y-4">
      {/* 1. Multi-Guide Plan Selector & "+ Nuova scheda guida" */}
      <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
        <div className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold tracking-tight text-slate-800 dark:text-white leading-snug break-words">
              Schede di alimentazione guida
            </h2>
            <p className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
              {guides.length === 0
                ? 'Nessuna scheda creata per questo cliente'
                : `${guides.length} ${guides.length === 1 ? 'scheda attiva' : 'schede attive'} per il cliente`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCreateNewGuide}
            className="w-full sm:w-auto h-9 px-3.5 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            <span>Nuova scheda guida</span>
          </button>
        </div>

        {guides.length > 0 && (
          <div
            role="tablist"
            aria-label="Seleziona scheda di alimentazione guida"
            className="px-4 pb-3 pt-1 border-t border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center gap-1.5"
          >
            {guides.map((g) => {
              const isSelected = g.id === selectedGuideId;
              const liveGuide = isSelected && draft ? draft : g;
              const gTotals = computeMealPlanGuideTotals(liveGuide);
              return (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectGuide(g.id)}
                  className={`h-9 px-3 rounded-[9px] border text-xs inline-flex items-center gap-2 transition-colors max-w-full cursor-pointer ${
                    isSelected
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#059669]/10 dark:bg-[#10B981]/15 text-slate-800 dark:text-white font-semibold'
                      : 'border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/60 text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  <span className="truncate max-w-[160px] sm:max-w-[200px]">
                    {liveGuide.title.trim() || 'Senza titolo'}
                  </span>
                  <span
                    className={`text-[11px] tabular-nums shrink-0 ${
                      isSelected
                        ? 'text-emerald-800 dark:text-[#10B981]'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    {gTotals.kcal.toLocaleString('it-IT')} kcal
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved / Deleted Toast Banner */}
      {savedNotice && (
        <div
          role="status"
          className="rounded-xl bg-white dark:bg-[#111113] border border-[#059669]/40 dark:border-[#10B981]/40 px-4 py-2.5 flex items-center gap-2 text-xs sm:text-[13px] font-medium text-slate-800 dark:text-white"
        >
          <Check className="w-4 h-4 text-emerald-800 dark:text-[#10B981] shrink-0" strokeWidth={2} />
          <span>{savedNotice}</span>
        </div>
      )}

      {!draft ? (
        <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none px-5 py-8 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800 dark:text-white">
            Crea una o più schede di alimentazione guida per questo cliente
          </p>
          <p className="text-xs text-slate-600 dark:text-[#8E8E93] max-w-md mx-auto leading-relaxed">
            Puoi preparare piani distinti come “Giorno Allenamento”, “Giorno Riposo”, “Piano A”
            o “Piano B”: il cliente potrà consultarli e applicare quello scelto al proprio diario.
          </p>
          <button
            type="button"
            onClick={handleCreateNewGuide}
            className="h-10 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span>Crea prima scheda guida</span>
          </button>
        </section>
      ) : (
        <>
          {/* 2. Active Guide Title, Actions & Real-Time Totals vs Client Targets */}
          <section className="rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/90 dark:border-[#222225] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="guide-plan-title"
                  className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1"
                >
                  Titolo scheda guida
                </label>
                <input
                  id="guide-plan-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Es. Giorno Allenamento, Giorno Riposo, Piano A..."
                  className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#059669] dark:focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-white placeholder:font-normal placeholder:text-slate-400 focus:outline-none transition-colors"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasContent && confirmAction !== 'clear' && (
                  <button
                    type="button"
                    onClick={() => setConfirmAction('clear')}
                    className="h-10 px-2.5 rounded-[10px] border border-slate-200/90 dark:border-[#222225] text-[12px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Svuota
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmAction('delete')}
                  aria-label={`Elimina scheda ${draft.title}`}
                  title="Elimina scheda"
                  className="h-10 w-10 rounded-[10px] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:border-[#DC2626]/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                </button>

                <button
                  type="button"
                  onClick={handleSaveGuide}
                  className="h-10 px-3.5 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] font-semibold text-[12px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Salva scheda</span>
                </button>
              </div>
            </div>

            {/* Inline Clear or Delete Confirmation */}
            {confirmAction !== null && (
              <div className="px-4 py-2.5 border-b border-slate-200/90 dark:border-[#222225] bg-slate-100/75 dark:bg-[#1C1C1E]/60 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-800 dark:text-white">
                  {confirmAction === 'delete'
                    ? `Vuoi eliminare definitivamente la scheda "${draft.title.trim() || 'Senza titolo'}"?`
                    : `Vuoi svuotare tutti i pasti della scheda "${draft.title.trim() || 'Senza titolo'}"?`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={
                      confirmAction === 'delete' ? handleDeleteGuide : handleClearGuide
                    }
                    className="h-8 px-3 rounded-[8px] bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#EF4444] text-white text-xs font-semibold cursor-pointer"
                  >
                    {confirmAction === 'delete' ? 'Elimina' : 'Conferma'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#222225] text-xs font-medium text-slate-800 dark:text-white cursor-pointer"
                  >
                    Annulla
                  </button>
                </div>
              </div>
            )}

            {/* Kcal Progress vs Target */}
            <div className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-[28px] font-semibold tabular-nums tracking-tight text-slate-800 dark:text-white">
                    {totals.kcal.toLocaleString('it-IT')}
                  </span>
                  <span className="text-xs sm:text-sm tabular-nums text-slate-600 dark:text-[#8E8E93]">
                    / {targets.targetKcal.toLocaleString('it-IT')} kcal target
                  </span>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    Math.abs(kcalDiff) <= 50
                      ? 'text-emerald-800 dark:text-[#10B981]'
                      : kcalDiff > 50
                      ? 'text-red-700 dark:text-[#F87171]'
                      : 'text-slate-600 dark:text-[#8E8E93]'
                  }`}
                >
                  {formatSignedDelta(kcalDiff, 'kcal')}
                </span>
              </div>

              <div className="h-[3px] w-full bg-slate-200 dark:bg-[#222225] overflow-hidden rounded-full">
                <div
                  className={`h-full transition-all duration-200 ${
                    kcalDiff > 100
                      ? 'bg-[#DC2626] dark:bg-[#F87171]'
                      : 'bg-[#059669] dark:bg-[#10B981]'
                  }`}
                  style={{ width: `${kcalPct}%` }}
                />
              </div>
            </div>

            {/* 3-Column Macro Comparison Strip */}
            <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-[#222225] border-t border-slate-200/90 dark:border-[#222225]">
              {macroComparisons.map((m) => {
                const pct =
                  m.target > 0 ? Math.min(100, Math.round((m.planned / m.target) * 100)) : 0;
                const diff = m.planned - m.target;
                return (
                  <div key={m.label} className="p-3 sm:p-3.5 space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                      {m.label}
                    </div>
                    <div className="text-xs sm:text-sm font-semibold tabular-nums text-slate-800 dark:text-white">
                      {m.planned.toFixed(0)}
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
                      {formatSignedDelta(diff, 'g')}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Fiber, Saturated Fat & Save Status Strip */}
            <div className="px-4 py-2.5 border-t border-slate-200/90 dark:border-[#222225] flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-slate-600 dark:text-[#8E8E93]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span>
                  Fibre:{' '}
                  <strong className="font-semibold text-slate-800 dark:text-white">
                    {totals.fiber.toFixed(1)} g
                  </strong>{' '}
                  / {targets.targetFiberG} g
                </span>
                <span>
                  Saturi:{' '}
                  <strong
                    className={`font-semibold ${
                      totals.saturatedFat > targets.targetSaturatedFatMaxG
                        ? 'text-red-700 dark:text-[#F87171]'
                        : 'text-slate-800 dark:text-white'
                    }`}
                  >
                    {totals.saturatedFat.toFixed(1)} g
                  </strong>{' '}
                  / max {targets.targetSaturatedFatMaxG} g
                </span>
              </div>

              {isDirty ? (
                <span className="font-semibold text-amber-800 dark:text-[#F59E0B]">
                  Modifiche non salvate
                </span>
              ) : savedDateLabel ? (
                <span>Salvata: {savedDateLabel}</span>
              ) : (
                <span>Non ancora salvata</span>
              )}
            </div>
          </section>

          {/* 3. 5 Meal Accordions (Colazione, Spuntino mattutino, Pranzo, Merenda, Cena) */}
          <div className="space-y-3">
            {MEAL_SECTIONS.map((sec) => {
              const meal = draft.meals[sec.id];
              const mealKcal = meal.items.reduce((acc, i) => acc + i.kcal, 0);
              const mealP = meal.items.reduce((acc, i) => acc + i.protein, 0);
              const mealC = meal.items.reduce((acc, i) => acc + i.carbs, 0);
              const mealF = meal.items.reduce((acc, i) => acc + i.fat, 0);
              const isSearchOpen = openSearchMeal === sec.id;

              const previewText =
                meal.items.length > 0
                  ? `${meal.items.length} ${meal.items.length === 1 ? 'alimento' : 'alimenti'} · ${mealKcal} kcal`
                  : 'Vuoto';

              const subtitleText =
                meal.items.length > 0
                  ? `C ${mealC.toFixed(1)}g · P ${mealP.toFixed(1)}g · G ${mealF.toFixed(1)}g${
                      meal.notes.trim() ? ' · Con note' : ''
                    }`
                  : meal.notes.trim()
                  ? 'Solo nota del professionista'
                  : 'Apri per aggiungere alimenti o note guida';

              return (
                <AccordionCard
                  key={`${draft.id}_${sec.id}`}
                  title={sec.label}
                  subtitle={subtitleText}
                  preview={previewText}
                  previewTone={meal.items.length > 0 ? 'emerald' : 'neutral'}
                  noPadding
                >
                  {/* Existing Items List */}
                  {meal.items.length > 0 ? (
                    <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
                      {meal.items.map((item) => {
                        const qtyText =
                          itemQtyDrafts[item.id] !== undefined
                            ? itemQtyDrafts[item.id]
                            : String(item.quantity);
                        return (
                          <div
                            key={item.id}
                            className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-[13.5px] font-medium text-slate-800 dark:text-white leading-snug break-words">
                                {item.foodName}
                              </div>
                              <div className="text-xs tabular-nums text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5">
                                {item.kcal} kcal · C {item.carbs.toFixed(1)}g · P{' '}
                                {item.protein.toFixed(1)}g · G {item.fat.toFixed(1)}g
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={qtyText}
                                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                onChange={(e) =>
                                  handleEditItemQty(sec.id, item.id, e.target.value)
                                }
                                onBlur={() => handleBlurItemQty(sec.id, item.id)}
                                aria-label={`Quantità per ${item.foodName}`}
                                className="w-16 h-8 px-2 text-right rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                              />
                              <span className="text-[11px] text-slate-600 dark:text-[#8E8E93] w-4">
                                {item.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(sec.id, item.id)}
                                aria-label={`Rimuovi ${item.foodName} da ${sec.label}`}
                                className="h-8 w-8 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-4 py-3 text-xs text-slate-600 dark:text-[#8E8E93]">
                      Nessun alimento inserito per {sec.label.toLowerCase()}.
                    </div>
                  )}

                  {/* Add Food Trigger & Inline Search Drawer */}
                  <div className="border-t border-slate-200/90 dark:border-[#222225]">
                    <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-slate-100/75 dark:bg-[#1C1C1E]/40">
                      <button
                        type="button"
                        onClick={() => {
                          if (isSearchOpen) {
                            setOpenSearchMeal(null);
                          } else {
                            setOpenSearchMeal(sec.id);
                            setSearchQuery('');
                            setMacroFilter('Tutti');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-[#10B981] hover:opacity-80 transition-opacity cursor-pointer"
                      >
                        {isSearchOpen ? (
                          <>
                            <X className="w-3.5 h-3.5" strokeWidth={2} />
                            <span>Chiudi ricerca alimenti</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                            <span>Aggiungi alimento a {sec.shortLabel}</span>
                          </>
                        )}
                      </button>

                      {isSearchOpen && (
                        <button
                          type="button"
                          onClick={() => setCustomModalOpen(true)}
                          className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          + Nuovo alimento
                        </button>
                      )}
                    </div>

                    {isSearchOpen && (
                      <div className="border-t border-slate-200/90 dark:border-[#222225]">
                        <div className="p-3.5 space-y-2.5 border-b border-slate-200/90 dark:border-[#222225]">
                          <div className="relative">
                            <Search
                              strokeWidth={1.75}
                              className="w-4 h-4 text-slate-600 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder={`Cerca tra ${fullCatalog.length} alimenti...`}
                              aria-label={`Cerca alimento per ${sec.label}`}
                              className="w-full h-10 pl-9 pr-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                            />
                          </div>

                          <div
                            role="tablist"
                            aria-label="Filtra per macronutriente"
                            className="grid grid-cols-4 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E]"
                          >
                            {(['Tutti', 'Carboidrati', 'Proteine', 'Grassi'] as const).map(
                              (cat) => {
                                const active = macroFilter === cat;
                                return (
                                  <button
                                    key={cat}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setMacroFilter(cat)}
                                    className={`h-8 rounded-[8px] text-[11px] sm:text-xs transition-colors whitespace-nowrap cursor-pointer ${
                                      active
                                        ? 'bg-white dark:bg-[#2C2C2E] text-emerald-800 dark:text-[#10B981] font-semibold'
                                        : 'text-slate-600 dark:text-[#8E8E93] font-medium hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    {cat}
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>

                        <div className="max-h-64 overflow-y-auto divide-y divide-slate-200/80 dark:divide-[#222225]">
                          {searchResults.length === 0 ? (
                            <div className="p-4 text-center text-xs text-slate-600 dark:text-[#8E8E93]">
                              Nessun alimento trovato.
                            </div>
                          ) : (
                            searchResults.map((food) => {
                              const qtyKey = `${sec.id}_${food.id}`;
                              const qtyVal =
                                addQuantities[qtyKey] ??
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
                                      {food.kcal} kcal · C {food.carbs} · P {food.protein} · G{' '}
                                      {food.fat} (100{food.defaultUnit})
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={qtyVal}
                                      onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                                      onChange={(e) =>
                                        setAddQuantities((prev) => ({
                                          ...prev,
                                          [qtyKey]: sanitizeDecimalInput(
                                            e.target.value,
                                            5000,
                                            qtyVal
                                          ),
                                        }))
                                      }
                                      aria-label={`Grammatura per ${food.name}`}
                                      className="w-16 h-9 px-2 text-right rounded-[8px] bg-slate-100/90 dark:bg-[#1C1C1E] text-xs font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
                                    />
                                    <span className="text-[11px] text-slate-600 dark:text-[#8E8E93] w-4">
                                      {food.defaultUnit}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleAddFoodToMeal(sec.id, food)}
                                      aria-label={`Aggiungi ${food.name} a ${sec.label}`}
                                      className="h-9 px-2.5 rounded-[8px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Optional Meal Notes */}
                  <div className="px-4 py-3 border-t border-slate-200/90 dark:border-[#222225]">
                    <label
                      htmlFor={`guide-notes-${draft.id}-${sec.id}`}
                      className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1.5"
                    >
                      Note del professionista (opzionale)
                    </label>
                    <textarea
                      id={`guide-notes-${draft.id}-${sec.id}`}
                      rows={2}
                      value={meal.notes}
                      onChange={(e) => handleUpdateMealNotes(sec.id, e.target.value)}
                      placeholder="Es. Alternative consentite, tempistiche rispetto all'allenamento o indicazioni pratiche..."
                      className="w-full rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent px-3 py-2 text-[12px] sm:text-[13px] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/55 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#059669] dark:focus:border-[#10B981] transition-colors resize-none"
                    />
                  </div>
                </AccordionCard>
              );
            })}
          </div>

          {/* Bottom Save CTA */}
          <button
            type="button"
            onClick={handleSaveGuide}
            className="w-full h-11 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] font-semibold text-[14px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" strokeWidth={2} />
            <span>Salva scheda "{draft.title.trim() || 'guida'}"</span>
          </button>
        </>
      )}

      <CustomFoodModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSave={handleSaveCustomFood}
      />
    </div>
  );
}
