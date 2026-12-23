import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { FoodItem, FoodMacroCategory } from '../../types/nutrition';
import {
  blockInvalidNumericKeyDown,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
} from '../../utils/numericInput';
import { FOOD_MACRO_CATEGORIES, inferFoodMacroCategory } from '../../utils/nutrition';

interface CustomFoodModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (food: FoodItem) => void;
}

export function CustomFoodModal({ open, onClose, onSave }: CustomFoodModalProps) {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<'g' | 'ml'>('g');
  const [macroCategory, setMacroCategory] = useState<FoodMacroCategory>('Carboidrati');
  const [macroCategoryTouched, setMacroCategoryTouched] = useState(false);
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [saturatedFat, setSaturatedFat] = useState('');
  const [fiber, setFiber] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parseDec = (val: string): number => {
    const n = Number(val.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const syncInferredMacroCategory = (nextP: string, nextC: string, nextF: string) => {
    if (macroCategoryTouched) return;
    setMacroCategory(
      inferFoodMacroCategory({
        protein: parseDec(nextP),
        carbs: parseDec(nextC),
        fat: parseDec(nextF),
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Inserisci il nome dell’alimento.');
      return;
    }

    const p = parseDec(protein);
    const c = parseDec(carbs);
    const f = parseDec(fat);
    const sat = parseDec(saturatedFat);
    const fib = parseDec(fiber);
    const k = kcal.trim()
      ? Number(kcal)
      : Math.round(p * 4 + c * 4 + f * 9);

    if (!Number.isFinite(k) || k < 0) {
      setError('Inserisci un valore calorico valido.');
      return;
    }

    const newFood: FoodItem = {
      id: `cf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      aliases: [trimmedName.toLowerCase()],
      category: 'Personalizzato',
      macroCategory,
      defaultUnit: unit,
      kcal: Math.round(k),
      protein: Number(p.toFixed(1)),
      carbs: Number(c.toFixed(1)),
      fat: Number(f.toFixed(1)),
      saturatedFat: Number(sat.toFixed(1)),
      fiber: Number(fib.toFixed(1)),
      isCustom: true,
    };

    onSave(newFood);
    setName('');
    setMacroCategory('Carboidrati');
    setMacroCategoryTouched(false);
    setKcal('');
    setProtein('');
    setCarbs('');
    setFat('');
    setSaturatedFat('');
    setFiber('');
    setError('');
    onClose();
  };

  const modal = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nuovo alimento personalizzato"
        className="relative z-10 w-full max-w-[calc(100vw-2rem)] sm:max-w-md max-h-[85dvh] overflow-y-auto rounded-xl bg-white dark:bg-[#111113] border border-slate-200/90 dark:border-[#222225] shadow-sm dark:shadow-none"
      >
        <div className="px-4 py-4 border-b border-slate-200/90 dark:border-[#222225] flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold tracking-tight text-slate-800 dark:text-white leading-snug break-words">
              Nuovo alimento personalizzato
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-1">
              Valori nutrizionali riferiti a 100 {unit}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="h-9 w-9 -mr-1.5 -mt-0.5 rounded-[8px] flex items-center justify-center shrink-0 text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1C1C1E] transition-colors cursor-pointer"
          >
            <X strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
              Nome alimento
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Es. Pane proteico artigianale"
              className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Unità base
              </label>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] h-10">
                {(['g', 'ml'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-[8px] text-xs font-semibold transition-colors cursor-pointer ${
                      unit === u
                        ? 'bg-white dark:bg-[#2C2C2E] text-slate-800 dark:text-white'
                        : 'text-slate-600 dark:text-[#8E8E93]'
                    }`}
                  >
                    100 {u}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Kcal (opz. auto)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={kcal}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, false)}
                onChange={(e) =>
                  setKcal(sanitizeIntegerInput(e.target.value, 950, kcal))
                }
                placeholder="Auto da macro"
                className="w-full h-10 px-3 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
              Macronutriente prevalente
            </label>
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] h-10">
              {FOOD_MACRO_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setMacroCategory(cat);
                    setMacroCategoryTouched(true);
                  }}
                  className={`rounded-[8px] text-xs transition-colors cursor-pointer ${
                    macroCategory === cat
                      ? 'bg-white dark:bg-[#2C2C2E] text-emerald-800 dark:text-[#10B981] font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93] font-medium'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Proteine (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={protein}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                onChange={(e) => {
                  const next = sanitizeDecimalInput(e.target.value, 100, protein);
                  setProtein(next);
                  syncInferredMacroCategory(next, carbs, fat);
                }}
                placeholder="0"
                className="w-full h-10 px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Carboidrati (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={carbs}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                onChange={(e) => {
                  const next = sanitizeDecimalInput(e.target.value, 100, carbs);
                  setCarbs(next);
                  syncInferredMacroCategory(protein, next, fat);
                }}
                placeholder="0"
                className="w-full h-10 px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Grassi (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={fat}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                onChange={(e) => {
                  const next = sanitizeDecimalInput(e.target.value, 100, fat);
                  setFat(next);
                  syncInferredMacroCategory(protein, carbs, next);
                }}
                placeholder="0"
                className="w-full h-10 px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Di cui saturi (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={saturatedFat}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                onChange={(e) =>
                  setSaturatedFat(
                    sanitizeDecimalInput(e.target.value, 100, saturatedFat)
                  )
                }
                placeholder="0"
                className="w-full h-10 px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] mb-1">
                Fibre (g)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={fiber}
                onKeyDown={(e) => blockInvalidNumericKeyDown(e, true)}
                onChange={(e) =>
                  setFiber(sanitizeDecimalInput(e.target.value, 100, fiber))
                }
                placeholder="0"
                className="w-full h-10 px-2.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-sm font-semibold tabular-nums text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#059669] dark:focus:ring-[#10B981]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 dark:text-[#F87171]">{error}</p>
          )}

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-[10px] bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-xs font-semibold text-slate-800 dark:text-white transition-colors cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="h-10 px-4 rounded-[10px] bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] text-xs font-semibold transition-colors cursor-pointer"
            >
              Salva alimento
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
