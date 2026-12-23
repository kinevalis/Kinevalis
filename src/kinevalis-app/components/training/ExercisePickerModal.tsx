import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type { AppRole } from '../../types/anthropometry';
import type {
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseImageMap,
  MuscleGroup,
  TrainingCategory,
} from '../../types/training';
import {
  compressExerciseImage,
  resolveExerciseCustomImage,
} from '../../utils/exerciseImages';
import { resolveExerciseGuide } from '../../utils/exerciseVisuals';
import {
  BASE_EXERCISES,
  EQUIPMENT_TYPES,
  LIBRARY_TRAINING_CATEGORIES,
  MUSCLE_GROUPS,
  deduplicateExerciseCatalog,
  formatMuscleGroupLabel,
  getTrainingCategoryMeta,
  groupExercisesByCategory,
  groupExercisesByEquipmentAndCategory,
  normalizeExerciseCatalogName,
  normalizeTrainingCategory,
} from '../../utils/training';
import { CustomSelect } from '../ui/CustomSelect';
import { ExerciseGuideModal } from './ExerciseGuideModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';

type CatalogGroupingMode = 'category' | 'equipment';
export type ExercisePickerContext = 'default' | 'forza' | 'potenza' | 'circuit-station';
type MuscleFilterValue = MuscleGroup | 'Tutti' | 'Full Body';
type EquipmentFilterValue =
  | EquipmentType
  | 'Tutti'
  | 'Box / Ostacoli'
  | 'Palla Medica';

const FULL_BODY_NAME_PATTERN =
  /turkish get-up|clean|snatch|thruster|burpee|bounding|broad jump|swing|farmer|suitcase carry|slam|push press|jerk|full body/i;
const BOX_HURDLE_NAME_PATTERN =
  /box|hurdle|ostacol|depth jump|drop jump|rialzo/i;
const MEDBALL_NAME_PATTERN = /medicine ball|palla medica|medball|slam/i;

const LIBRARY_MUSCLE_FILTER_OPTIONS: MuscleFilterValue[] = [
  'Tutti',
  'Petto',
  'Dorso',
  'Spalle',
  'Bicipiti',
  'Tricipiti',
  'Avambracci',
  'Quadricipiti',
  'Femorali',
  'Glutei',
  'Polpacci',
  'Core',
  'Full Body',
];

const LIBRARY_EQUIPMENT_FILTER_OPTIONS: EquipmentFilterValue[] = [
  'Tutti',
  'Bilanciere',
  'Manubri',
  'Cavi',
  'Macchine',
  'Corpo Libero',
  'Kettlebell',
  'Box / Ostacoli',
  'Palla Medica',
];

interface ExercisePickerModalProps {
  open: boolean;
  mode?: 'select' | 'browse';
  pickerContext?: ExercisePickerContext;
  role?: AppRole;
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  onClose: () => void;
  onSelectExercise?: (
    name: string,
    muscleGroup: MuscleGroup,
    category?: TrainingCategory
  ) => void;
  onAddCustomExercise: (item: ExerciseCatalogItem) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSetExerciseImage?: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

export function ExercisePickerModal({
  open,
  mode = 'select',
  pickerContext = 'default',
  role = 'operator',
  customExercises,
  exerciseImages,
  onClose,
  onSelectExercise,
  onAddCustomExercise,
  onDeleteCustomExercise,
  onSetExerciseImage,
}: ExercisePickerModalProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Tutte' | 'forza' | 'potenza'>('Tutte');
  const [muscleFilter, setMuscleFilter] = useState<MuscleFilterValue>('Tutti');
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentFilterValue>('Tutti');
  const [groupingMode, setGroupingMode] = useState<CatalogGroupingMode>('category');
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<'forza' | 'potenza'>('forza');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('Petto');
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>('Manubri');
  const [customImagePreview, setCustomImagePreview] = useState<string | undefined>(undefined);
  const [customImageProcessing, setCustomImageProcessing] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick row photo upload state (Operator Only)
  const rowFileInputRef = useRef<HTMLInputElement>(null);
  const customFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetName, setUploadTargetName] = useState<string | null>(null);
  const [rowUploadError, setRowUploadError] = useState<string | null>(null);
  const [rowUploadingName, setRowUploadingName] = useState<string | null>(null);

  // Direct ExerciseGuideModal preview (triggered by "Guida Esercizio" button or browse row tap)
  const [previewItem, setPreviewItem] = useState<ExerciseCatalogItem | null>(null);

  useEffect(() => {
    if (open) {
      setCategoryFilter(pickerContext === 'forza' ? 'forza' : 'Tutte');
      setCustomCategory(pickerContext === 'potenza' ? 'potenza' : 'forza');
    }
  }, [open, pickerContext]);

  const canManagePhotos = role === 'operator' && Boolean(onSetExerciseImage);

  // Exercise Library shows Forza + Potenza, except Forza-only context which shows strictly Forza / Ipertrofia
  const combinedCatalog = useMemo<ExerciseCatalogItem[]>(() => {
    return deduplicateExerciseCatalog(customExercises, BASE_EXERCISES).filter((item) => {
      const cat = normalizeTrainingCategory(item.category);
      if (pickerContext === 'forza') {
        return cat === 'forza';
      }
      return cat === 'forza' || cat === 'potenza';
    });
  }, [customExercises, pickerContext]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedCatalog.filter((item) => {
      const itemCategory = normalizeTrainingCategory(item.category);
      if (categoryFilter !== 'Tutte' && itemCategory !== categoryFilter) return false;

      if (muscleFilter === 'Full Body') {
        if (!FULL_BODY_NAME_PATTERN.test(item.name)) return false;
      } else if (muscleFilter !== 'Tutti' && item.muscleGroup !== muscleFilter) {
        return false;
      }

      if (equipmentFilter === 'Box / Ostacoli') {
        if (!BOX_HURDLE_NAME_PATTERN.test(item.name)) return false;
      } else if (equipmentFilter === 'Palla Medica') {
        if (!MEDBALL_NAME_PATTERN.test(item.name)) return false;
      } else if (equipmentFilter !== 'Tutti' && item.equipment !== equipmentFilter) {
        return false;
      }

      if (!q) return true;
      const muscleLabel =
        item.muscleGroup === 'Core' ? 'core addome addominali' : item.muscleGroup.toLowerCase();
      const eqSearchLabel = item.equipment ? item.equipment.toLowerCase() : '';
      const catMeta = getTrainingCategoryMeta(itemCategory);
      return (
        item.name.toLowerCase().includes(q) ||
        muscleLabel.includes(q) ||
        eqSearchLabel.includes(q) ||
        catMeta.label.toLowerCase().includes(q)
      );
    });
  }, [combinedCatalog, search, categoryFilter, muscleFilter, equipmentFilter]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    (pickerContext !== 'forza' && categoryFilter !== 'Tutte') ||
    muscleFilter !== 'Tutti' ||
    equipmentFilter !== 'Tutti';

  const resetAllFilters = () => {
    setSearch('');
    setCategoryFilter(pickerContext === 'forza' ? 'forza' : 'Tutte');
    setMuscleFilter('Tutti');
    setEquipmentFilter('Tutti');
  };

  // Whenever a standard equipment filter is active or the Operator selects "Per Attrezzo",
  // enforce the strict 3-level hierarchy: Equipment -> Muscle Category -> Exercises A -> Z.
  const isStandardEquipmentFilter =
    equipmentFilter !== 'Tutti' &&
    equipmentFilter !== 'Box / Ostacoli' &&
    equipmentFilter !== 'Palla Medica';

  const effectiveGroupingMode: CatalogGroupingMode = isStandardEquipmentFilter
    ? 'equipment'
    : groupingMode;

  const groupedByCategory = useMemo(
    () => groupExercisesByCategory(filtered),
    [filtered]
  );

  const groupedByEquipment = useMemo(
    () => groupExercisesByEquipmentAndCategory(filtered),
    [filtered]
  );

  const previewGuide = useMemo(() => {
    if (!previewItem) return null;
    return resolveExerciseGuide({
      name: previewItem.name,
      muscleGroup: previewItem.muscleGroup,
      equipment: previewItem.equipment,
      category: normalizeTrainingCategory(previewItem.category),
      customExercises,
    });
  }, [previewItem, customExercises]);

  if (!open) return null;

  const handleCustomPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setCustomImageProcessing(true);
    try {
      const compressed = await compressExerciseImage(file);
      setCustomImagePreview(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossibile elaborare la foto selezionata.'
      );
    } finally {
      setCustomImageProcessing(false);
    }
  };

  const handleRowPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetName = uploadTargetName;
    setUploadTargetName(null);
    if (!file || !targetName || !onSetExerciseImage) return;

    setRowUploadError(null);
    setRowUploadingName(targetName);
    try {
      const compressed = await compressExerciseImage(file);
      const res = onSetExerciseImage(targetName, compressed);
      if (!res.ok) {
        setRowUploadError(res.error ?? 'Impossibile salvare la foto esercizio.');
      }
    } catch (err) {
      setRowUploadError(
        err instanceof Error ? err.message : 'Impossibile elaborare la foto selezionata.'
      );
    } finally {
      setRowUploadingName(null);
    }
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) {
      setErrorMsg('Inserisci il nome dell’esercizio.');
      return;
    }
    const normalizedNew = normalizeExerciseCatalogName(trimmed);
    const alreadyExists = combinedCatalog.some(
      (ex) => normalizeExerciseCatalogName(ex.name) === normalizedNew
    );
    if (alreadyExists) {
      setErrorMsg('Questo esercizio è già presente nella libreria.');
      return;
    }
    const newItem: ExerciseCatalogItem = {
      id: `cex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      muscleGroup: customMuscle,
      equipment: customEquipment,
      category: customCategory,
      isCustom: true,
      ...(customImagePreview ? { customImageUrl: customImagePreview } : {}),
    };
    onAddCustomExercise(newItem);
    setCustomName('');
    setCustomImagePreview(undefined);
    setShowCustomForm(false);
    setErrorMsg(null);

    if (mode === 'select' && onSelectExercise) {
      onSelectExercise(newItem.name, newItem.muscleGroup, newItem.category);
      onClose();
    }
  };

  const renderExerciseRow = (item: ExerciseCatalogItem) => {
    const itemCat = normalizeTrainingCategory(item.category);
    const supportsVisualsAndGuides = itemCat === 'forza' || itemCat === 'potenza';
    const hasCustomPhoto =
      supportsVisualsAndGuides &&
      Boolean(resolveExerciseCustomImage(item.name, exerciseImages, customExercises));
    const isUploadingThis = rowUploadingName === item.name;

    return (
      <div
        key={item.id}
        className="px-4 py-2.5 flex items-center justify-between gap-2.5 hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]/60 transition-colors"
      >
        {supportsVisualsAndGuides && (
          <ExerciseThumbnail
            name={item.name}
            muscleGroup={item.muscleGroup}
            equipment={item.equipment}
            category={itemCat}
            role={role}
            exerciseImages={exerciseImages}
            customExercises={customExercises}
            onSetExerciseImage={canManagePhotos ? onSetExerciseImage : undefined}
          />
        )}

        <button
          type="button"
          onClick={() => {
            if (mode === 'select' && onSelectExercise) {
              onSelectExercise(
                item.name,
                item.muscleGroup,
                itemCat
              );
              onClose();
            } else if (supportsVisualsAndGuides) {
              setPreviewItem(item);
            }
          }}
          className="flex-1 min-w-0 text-left py-0.5 cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[13.5px] font-medium text-slate-800 dark:text-[#FFFFFF] leading-snug break-words">
              {item.name}
            </span>
            {(() => {
              const catMeta = getTrainingCategoryMeta(item.category);
              return (
                <span
                  className={`shrink-0 rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${catMeta.badgeClass}`}
                >
                  {catMeta.shortLabel}
                </span>
              );
            })()}
          </div>
          <div className="text-xs text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-0.5 flex flex-wrap items-center gap-x-1.5">
            <span>{formatMuscleGroupLabel(item.muscleGroup)}</span>
            {item.equipment && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.equipment}</span>
              </>
            )}
            {item.isCustom && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-orange-800 dark:text-[#F97316] font-medium">
                  Personalizzato
                </span>
              </>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {supportsVisualsAndGuides && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewItem(item);
              }}
              aria-label={`Apri Guida Esercizio per ${item.name}`}
              title="Guida Esercizio"
              className="h-8 w-8 rounded-lg border border-slate-200/90 dark:border-[#2C2C2E] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white hover:border-[#EA580C]/60 dark:hover:border-[#F97316]/60 flex items-center justify-center transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}

          {supportsVisualsAndGuides && canManagePhotos && (
            <>
              <button
                type="button"
                disabled={isUploadingThis}
                onClick={(e) => {
                  e.stopPropagation();
                  setRowUploadError(null);
                  setUploadTargetName(item.name);
                  rowFileInputRef.current?.click();
                }}
                aria-label={
                  hasCustomPhoto
                    ? `Cambia foto per ${item.name}`
                    : `Carica foto per ${item.name}`
                }
                title={hasCustomPhoto ? 'Cambia foto' : 'Carica foto'}
                className={`h-8 px-2 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                  hasCustomPhoto
                    ? 'border-[#EA580C]/40 dark:border-[#F97316]/40 text-orange-800 dark:text-[#F97316] hover:bg-[#EA580C]/5'
                    : 'border-slate-200/90 dark:border-[#2C2C2E] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span className="hidden sm:inline">
                  {isUploadingThis
                    ? '...'
                    : hasCustomPhoto
                    ? 'Foto'
                    : 'Carica foto'}
                </span>
              </button>

              {hasCustomPhoto && onSetExerciseImage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRowUploadError(null);
                    const res = onSetExerciseImage(item.name, undefined);
                    if (!res.ok) {
                      setRowUploadError(res.error ?? 'Impossibile rimuovere la foto.');
                    }
                  }}
                  aria-label={`Rimuovi foto di ${item.name}`}
                  title="Rimuovi foto"
                  className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              )}
            </>
          )}

          {item.isCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustomExercise(item.id)}
              aria-label={`Elimina esercizio personalizzato ${item.name}`}
              title="Elimina esercizio personalizzato"
              className="h-8 w-8 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111113] border-t sm:border border-slate-200/90 dark:border-[#222225] overflow-hidden">
        {/* Shared Hidden File Input for Quick Row Photo Uploads (Operator Only) */}
        {canManagePhotos && (
          <input
            ref={rowFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleRowPhotoPick}
            className="sr-only"
            aria-label="Carica foto per esercizio"
          />
        )}

        {/* Header & Filters */}
        <div className="p-4 border-b border-slate-200/90 dark:border-[#222225] space-y-2.5 shrink-0">
          {/* Top Row: Single-line Title + Close Button (never wraps even on narrow smartphones) */}
          <div className="flex items-center justify-between gap-2">
            <h2
              id="exercise-picker-title"
              className="text-[14px] sm:text-lg font-semibold tracking-tight leading-none whitespace-nowrap text-slate-800 dark:text-[#FFFFFF]"
            >
              {pickerContext === 'forza'
                ? 'Scegli esercizio · Forza / Ipertrofia'
                : pickerContext === 'potenza'
                ? 'Scegli esercizio · Potenza / Pliometria'
                : pickerContext === 'circuit-station'
                ? 'Aggiungi stazione dalla Libreria'
                : 'Libreria esercizi'}
            </h2>

            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi libreria esercizi"
              className="h-8 w-8 sm:h-9 sm:w-9 -mr-1 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Second Row: Counter Subtitle + Segmented Grouping Toggle */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-snug tabular-nums">
              {filtered.length} di {combinedCatalog.length} esercizi · Ordine A–Z
              {pickerContext === 'forza'
                ? ' · Solo Forza / Ipertrofia'
                : pickerContext === 'potenza'
                ? ' · Potenza + Forza'
                : mode === 'browse'
                ? ' · Tocca per guida o foto'
                : ''}
            </p>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              {/* Hierarchy View Toggle (Category A-Z vs Equipment -> Category -> A-Z) */}
              <div
                className="w-full sm:w-auto grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225]"
                role="group"
                aria-label="Modalità raggruppamento esercizi"
              >
                <button
                  type="button"
                  onClick={() => {
                    setGroupingMode('category');
                    if (equipmentFilter !== 'Tutti') {
                      setEquipmentFilter('Tutti');
                    }
                  }}
                  className={`h-8 px-3 rounded-[7px] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    effectiveGroupingMode === 'category'
                      ? 'bg-white dark:bg-[#111113] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Per Categoria
                </button>
                <button
                  type="button"
                  onClick={() => setGroupingMode('equipment')}
                  className={`h-8 px-3 rounded-[7px] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    effectiveGroupingMode === 'equipment'
                      ? 'bg-white dark:bg-[#111113] text-slate-800 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Per Attrezzo
                </button>
              </div>
            </div>
          </div>

          {rowUploadError && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3 py-2 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
            >
              {rowUploadError}
            </div>
          )}

          {/* Search Input + Quick Custom Exercise Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-600 dark:text-[#8E8E93] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per nome, muscolo o attrezzo..."
                className="w-full h-10 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] pl-9 pr-3 text-[13px] text-slate-800 dark:text-[#FFFFFF] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93]/50 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCustomForm((prev) => !prev);
                if (!showCustomForm && search.trim()) {
                  setCustomName(search.trim());
                }
                setErrorMsg(null);
              }}
              className={`h-10 px-3 rounded-[10px] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showCustomForm
                  ? 'bg-[#EA580C] dark:bg-[#F97316] text-white'
                  : 'border border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E]'
              }`}
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>Nuovo</span>
            </button>
          </div>

          {/* Inline Custom Exercise Form */}
          {showCustomForm && (
            <form
              onSubmit={handleCreateCustom}
              className="rounded-xl border border-slate-200/90 dark:border-[#222225] p-3 space-y-2.5"
            >
              <div className="text-[12px] font-semibold text-slate-800 dark:text-[#FFFFFF]">
                Nuovo esercizio personalizzato
              </div>
              {errorMsg && (
                <div className="text-[12px] font-medium text-red-700 dark:text-[#EF4444]">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <ExerciseThumbnail
                  name={customName || 'Esercizio'}
                  muscleGroup={customMuscle}
                  equipment={customEquipment}
                  category={customCategory}
                  role={role}
                  exerciseImages={exerciseImages}
                  previewImageUrl={customImagePreview}
                  interactive={false}
                />
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setCustomName(e.target.value);
                  }}
                  placeholder="Nome esercizio (es. Belt Squat, Jump Squat)"
                  className="flex-1 h-10 rounded-lg bg-slate-100/90 dark:bg-[#1C1C1E] px-3 text-[13px] text-slate-800 dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                />
              </div>

              <div
                className={`grid grid-cols-1 gap-2 ${
                  pickerContext === 'forza' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                }`}
              >
                {pickerContext !== 'forza' && (
                  <CustomSelect<'forza' | 'potenza'>
                    value={customCategory}
                    onChange={(val) => setCustomCategory(val)}
                    ariaLabel="Categoria allenamento"
                    size="sm"
                    options={LIBRARY_TRAINING_CATEGORIES.map((cat) => ({
                      value: cat.id as 'forza' | 'potenza',
                      label: cat.label,
                      dotHex: cat.hex,
                    }))}
                  />
                )}
                <CustomSelect<MuscleGroup>
                  value={customMuscle}
                  onChange={(val) => setCustomMuscle(val)}
                  ariaLabel="Gruppo muscolare principale"
                  size="sm"
                  options={MUSCLE_GROUPS.map((mg) => ({
                    value: mg,
                    label: formatMuscleGroupLabel(mg),
                  }))}
                />
                <CustomSelect<EquipmentType>
                  value={customEquipment}
                  onChange={(val) => setCustomEquipment(val)}
                  ariaLabel="Attrezzo"
                  size="sm"
                  options={EQUIPMENT_TYPES.map((eq) => ({
                    value: eq,
                    label: eq,
                  }))}
                />
              </div>

              {canManagePhotos && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pt-0.5">
                  <input
                    ref={customFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCustomPhotoPick}
                    className="sr-only"
                    aria-label="Carica foto opzionale per nuovo esercizio"
                  />
                  <span className="text-xs text-slate-600 dark:text-[#8E8E93]">
                    Foto personalizzata (opzionale)
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={customImageProcessing}
                      onClick={() => customFileInputRef.current?.click()}
                      className="h-8 px-2.5 rounded-lg border border-slate-200/90 dark:border-[#2C2C2E] bg-white dark:bg-[#111113] text-[11px] font-medium text-slate-800 dark:text-white hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Camera strokeWidth={1.75} className="w-3.5 h-3.5" />
                      <span>
                        {customImageProcessing
                          ? '...'
                          : customImagePreview
                          ? 'Cambia foto'
                          : 'Carica foto'}
                      </span>
                    </button>
                    {customImagePreview && (
                      <button
                        type="button"
                        onClick={() => setCustomImagePreview(undefined)}
                        aria-label="Rimuovi foto selezionata"
                        className="h-8 px-2 rounded-lg border border-slate-200/90 dark:border-[#2C2C2E] text-red-700 dark:text-[#EF4444] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={customImageProcessing}
                className="w-full h-9 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#F97316] dark:hover:bg-[#EA580C] text-white text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {mode === 'select' ? 'Salva e aggiungi' : 'Salva esercizio'}
              </button>
            </form>
          )}

          {/* Compact Filter System — Zero Horizontal Scrollbars on Mobile & Desktop */}
          <div className="space-y-2">
            {/* Row 2: Fixed 3-Column Category Grid (hidden when locked strictly to Forza / Ipertrofia) */}
            {pickerContext !== 'forza' && (
              <div
                className="grid grid-cols-3 gap-1.5"
                role="group"
                aria-label="Filtra per categoria allenamento"
              >
                {(pickerContext === 'potenza'
                  ? ([
                      {
                        key: 'Tutte',
                        mobileLabel: 'Tutte',
                        desktopLabel: 'Tutti (Potenza + Forza)',
                        dotClass: null,
                      },
                      {
                        key: 'potenza',
                        mobileLabel: 'Solo Potenza',
                        desktopLabel: 'Solo Potenza',
                        dotClass: getTrainingCategoryMeta('potenza').dotClass,
                      },
                      {
                        key: 'forza',
                        mobileLabel: 'Solo Forza',
                        desktopLabel: 'Solo Forza',
                        dotClass: getTrainingCategoryMeta('forza').dotClass,
                      },
                    ] as const)
                  : ([
                      {
                        key: 'Tutte',
                        mobileLabel: 'Tutte',
                        desktopLabel: 'Tutte',
                        dotClass: null,
                      },
                      {
                        key: 'forza',
                        mobileLabel: 'Forza',
                        desktopLabel: 'Forza / Ipertrofia',
                        dotClass: getTrainingCategoryMeta('forza').dotClass,
                      },
                      {
                        key: 'potenza',
                        mobileLabel: 'Potenza',
                        desktopLabel: 'Potenza / Pliometria',
                        dotClass: getTrainingCategoryMeta('potenza').dotClass,
                      },
                    ] as const)
                ).map((opt) => {
                  const active = categoryFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setCategoryFilter(opt.key);
                        if (opt.key !== 'Tutte') {
                          setCustomCategory(opt.key);
                        }
                      }}
                      className={`h-8 px-2 rounded-lg text-[11.5px] font-medium min-w-0 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-800 dark:bg-white text-white dark:text-[#000000] font-semibold'
                          : 'bg-slate-100/90 dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#2C2C2E] text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
                      }`}
                    >
                      {opt.dotClass && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate sm:hidden">{opt.mobileLabel}</span>
                      <span className="truncate hidden sm:inline">{opt.desktopLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Row 3 (Mobile < 768px): Two Side-by-Side Compact CustomSelect Dropdowns */}
            <div className="grid grid-cols-2 gap-2 md:hidden">
              <CustomSelect<MuscleFilterValue>
                value={muscleFilter}
                onChange={(val) => setMuscleFilter(val)}
                ariaLabel="Filtra per gruppo muscolare"
                size="sm"
                tone={muscleFilter !== 'Tutti' ? 'active-orange' : 'default'}
                options={LIBRARY_MUSCLE_FILTER_OPTIONS.map((group) => ({
                  value: group,
                  label:
                    group === 'Tutti'
                      ? 'Muscolo: Tutti'
                      : group === 'Core'
                      ? 'Addome / Core'
                      : group,
                }))}
              />

              <CustomSelect<EquipmentFilterValue>
                value={equipmentFilter}
                onChange={(nextEq) => {
                  setEquipmentFilter(nextEq);
                  if (
                    nextEq !== 'Tutti' &&
                    nextEq !== 'Box / Ostacoli' &&
                    nextEq !== 'Palla Medica'
                  ) {
                    setGroupingMode('equipment');
                  }
                }}
                ariaLabel="Filtra per attrezzo"
                size="sm"
                tone={equipmentFilter !== 'Tutti' ? 'active-solid' : 'default'}
                options={LIBRARY_EQUIPMENT_FILTER_OPTIONS.map((eq) => ({
                  value: eq,
                  label: eq === 'Tutti' ? 'Attrezzo: Tutti' : eq,
                }))}
              />
            </div>

            {/* Row 3 (Desktop >= 768px): Natural Wrapping Pills (Zero Scrollbars) */}
            <div className="hidden md:block space-y-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {LIBRARY_MUSCLE_FILTER_OPTIONS.map((group) => {
                  const active = muscleFilter === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setMuscleFilter(group)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EA580C] dark:bg-[#F97316] text-white font-semibold'
                          : 'bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
                      }`}
                    >
                      {group === 'Tutti'
                        ? 'Tutti i muscoli'
                        : group === 'Core'
                        ? 'Addome / Core'
                        : group}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {LIBRARY_EQUIPMENT_FILTER_OPTIONS.map((eq) => {
                  const active = equipmentFilter === eq;
                  return (
                    <button
                      key={eq}
                      type="button"
                      onClick={() => {
                        setEquipmentFilter(eq);
                        if (
                          eq !== 'Tutti' &&
                          eq !== 'Box / Ostacoli' &&
                          eq !== 'Palla Medica'
                        ) {
                          setGroupingMode('equipment');
                        }
                      }}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-800 dark:bg-white text-white dark:text-[#000000] font-semibold'
                          : 'border border-slate-200/90 dark:border-[#222225] text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF]'
                      }`}
                    >
                      {eq === 'Tutti' ? 'Tutti gli attrezzi' : eq}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 4 (Conditional): Found Exercises Counter + Quick Reset */}
            {hasActiveFilters && (
              <div className="flex items-center justify-between gap-2 pt-0.5 text-[11.5px]">
                <span className="text-slate-600 dark:text-[#8E8E93] tabular-nums font-medium">
                  {filtered.length}{' '}
                  {filtered.length === 1 ? 'esercizio trovato' : 'esercizi'}
                </span>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 font-semibold text-orange-800 dark:text-[#F97316] hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={2} />
                  <span>Azzera filtri</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Hierarchically Grouped & Alphabetically Sorted Exercise List */}
        <div className="flex-1 overflow-y-auto no-scrollbar">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-[13px] text-slate-600 dark:text-[#8E8E93]">
                Nessun esercizio corrisponde ai filtri selezionati.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="h-9 px-3.5 rounded-[10px] bg-slate-100/90 dark:bg-[#1C1C1E] text-slate-800 dark:text-[#FFFFFF] text-[12px] font-medium cursor-pointer"
                  >
                    Azzera filtri
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCustomName(search.trim());
                    setShowCustomForm(true);
                  }}
                  className="h-9 px-3.5 rounded-[10px] bg-[#EA580C] dark:bg-[#F97316] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Nuovo esercizio</span>
                </button>
              </div>
            </div>
          ) : effectiveGroupingMode === 'equipment' ? (
            <div>
              {groupedByEquipment.map((eqGroup) => (
                <section
                  key={eqGroup.equipment}
                  aria-label={`Attrezzo ${eqGroup.label}`}
                  className="border-b border-slate-200/90 dark:border-[#222225] last:border-b-0"
                >
                  {/* Level 1: Equipment Header */}
                  <div className="sticky top-0 z-20 px-4 py-2 bg-[#F5F7FA] dark:bg-[#18181B] border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] truncate">
                      {eqGroup.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] tabular-nums shrink-0">
                      {eqGroup.totalCount}
                    </span>
                  </div>

                  {/* Level 2: Muscle Category Sub-Groups (non-empty only) */}
                  {eqGroup.categories.map((catGroup) => (
                    <div key={`${eqGroup.equipment}_${catGroup.muscleGroup}`}>
                      <div className="px-4 py-1.5 bg-white dark:bg-[#111113] border-b border-slate-200/80 dark:border-[#222225]/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-orange-800 dark:text-[#F97316]">
                          {catGroup.label}
                        </span>
                        <span className="text-[10px] font-medium text-slate-600 dark:text-[#8E8E93] tabular-nums">
                          {catGroup.exercises.length}
                        </span>
                      </div>

                      {/* Level 3: Exercises sorted A -> Z */}
                      <div className="divide-y divide-slate-200/80 dark:divide-[#222225]/70">
                        {catGroup.exercises.map(renderExerciseRow)}
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <div>
              {groupedByCategory.map((catGroup) => (
                <section
                  key={catGroup.muscleGroup}
                  aria-label={`Categoria ${catGroup.label}`}
                  className="border-b border-slate-200/90 dark:border-[#222225] last:border-b-0"
                >
                  {/* Muscle Category Header */}
                  <div className="sticky top-0 z-10 px-4 py-2 bg-[#F5F7FA] dark:bg-[#18181B] border-b border-slate-200/90 dark:border-[#222225] flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF]">
                      {catGroup.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93] tabular-nums">
                      {catGroup.exercises.length}
                    </span>
                  </div>

                  {/* Exercises sorted A -> Z within Category */}
                  <div className="divide-y divide-slate-200/80 dark:divide-[#222225]/70">
                    {catGroup.exercises.map(renderExerciseRow)}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Exercise Guide Modal (triggered by Guida button or browse-mode row tap) */}
      {previewItem && previewGuide && (
        <ExerciseGuideModal
          open={Boolean(previewItem)}
          guide={previewGuide}
          category={normalizeTrainingCategory(previewItem.category)}
          customImageUrl={resolveExerciseCustomImage(
            previewItem.name,
            exerciseImages,
            customExercises
          )}
          role={role}
          onClose={() => setPreviewItem(null)}
          onSetExerciseImage={canManagePhotos ? onSetExerciseImage : undefined}
        />
      )}
    </div>
  );
}
