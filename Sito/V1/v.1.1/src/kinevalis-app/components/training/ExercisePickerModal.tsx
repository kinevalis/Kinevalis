import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Camera, Plus, Search, Trash2, X } from 'lucide-react';
import type { AppRole } from '../../types/anthropometry';
import type {
  EquipmentType,
  ExerciseCatalogItem,
  ExerciseImageMap,
  MuscleGroup,
} from '../../types/training';
import {
  compressExerciseImage,
  resolveExerciseCustomImage,
} from '../../utils/exerciseImages';
import { resolveExerciseGuide } from '../../utils/exerciseVisuals';
import {
  BASE_EXERCISES,
  EQUIPMENT_TYPES,
  MUSCLE_GROUPS,
  deduplicateExerciseCatalog,
  formatMuscleGroupLabel,
  groupExercisesByCategory,
  groupExercisesByEquipmentAndCategory,
  normalizeExerciseCatalogName,
} from '../../utils/training';
import { ExerciseGuideModal } from './ExerciseGuideModal';
import { ExerciseThumbnail } from './ExerciseThumbnail';

type CatalogGroupingMode = 'category' | 'equipment';

interface ExercisePickerModalProps {
  open: boolean;
  mode?: 'select' | 'browse';
  role?: AppRole;
  customExercises: ExerciseCatalogItem[];
  exerciseImages: ExerciseImageMap;
  onClose: () => void;
  onSelectExercise?: (name: string, muscleGroup: MuscleGroup) => void;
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
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'Tutti'>('Tutti');
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentType | 'Tutti'>('Tutti');
  const [groupingMode, setGroupingMode] = useState<CatalogGroupingMode>('category');
  const [customName, setCustomName] = useState('');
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

  const canManagePhotos = role === 'operator' && Boolean(onSetExerciseImage);

  const combinedCatalog = useMemo<ExerciseCatalogItem[]>(() => {
    return deduplicateExerciseCatalog(customExercises, BASE_EXERCISES);
  }, [customExercises]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedCatalog.filter((item) => {
      if (muscleFilter !== 'Tutti' && item.muscleGroup !== muscleFilter) return false;
      if (equipmentFilter !== 'Tutti' && item.equipment !== equipmentFilter) return false;
      if (!q) return true;
      const muscleLabel =
        item.muscleGroup === 'Core' ? 'core addome addominali' : item.muscleGroup.toLowerCase();
      const eqSearchLabel = item.equipment ? item.equipment.toLowerCase() : '';
      return (
        item.name.toLowerCase().includes(q) ||
        muscleLabel.includes(q) ||
        eqSearchLabel.includes(q)
      );
    });
  }, [combinedCatalog, search, muscleFilter, equipmentFilter]);

  // Whenever an equipment filter is active or the Operator selects "Per Attrezzo",
  // enforce the strict 3-level hierarchy: Equipment -> Muscle Category -> Exercises A -> Z.
  const effectiveGroupingMode: CatalogGroupingMode =
    equipmentFilter !== 'Tutti' ? 'equipment' : groupingMode;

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
      isCustom: true,
      ...(customImagePreview ? { customImageUrl: customImagePreview } : {}),
    };
    onAddCustomExercise(newItem);
    setCustomName('');
    setCustomImagePreview(undefined);
    setShowCustomForm(false);
    setErrorMsg(null);

    if (mode === 'select' && onSelectExercise) {
      onSelectExercise(newItem.name, newItem.muscleGroup);
      onClose();
    }
  };

  const renderExerciseRow = (item: ExerciseCatalogItem) => {
    const hasCustomPhoto = Boolean(
      resolveExerciseCustomImage(item.name, exerciseImages, customExercises)
    );
    const isUploadingThis = rowUploadingName === item.name;

    return (
      <div
        key={item.id}
        className="px-4 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E]/60 transition-colors"
      >
        <ExerciseThumbnail
          name={item.name}
          muscleGroup={item.muscleGroup}
          equipment={item.equipment}
          role={role}
          exerciseImages={exerciseImages}
          customExercises={customExercises}
          onSetExerciseImage={canManagePhotos ? onSetExerciseImage : undefined}
        />

        <button
          type="button"
          onClick={() => {
            if (mode === 'select' && onSelectExercise) {
              onSelectExercise(item.name, item.muscleGroup);
              onClose();
            } else {
              setPreviewItem(item);
            }
          }}
          className="flex-1 min-w-0 text-left py-0.5 cursor-pointer"
        >
          <div className="text-[13px] font-medium text-[#111113] dark:text-[#FFFFFF] truncate">
            {item.name}
          </div>
          <div className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5 flex flex-wrap items-center gap-x-1.5">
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
                <span className="text-[#EA580C] dark:text-[#F97316] font-medium">
                  Personalizzato
                </span>
              </>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewItem(item);
            }}
            aria-label={`Apri Guida Esercizio per ${item.name}`}
            title="Guida Esercizio"
            className="h-8 w-8 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white hover:border-[#EA580C]/60 dark:hover:border-[#F97316]/60 flex items-center justify-center transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          {canManagePhotos && (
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
                    ? 'border-[#EA580C]/40 dark:border-[#F97316]/40 text-[#EA580C] dark:text-[#F97316] hover:bg-[#EA580C]/5'
                    : 'border-[#E5E5EA] dark:border-[#2C2C2E] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white'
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
                  className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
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
              className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] flex items-center justify-center shrink-0 cursor-pointer"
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
      <div className="w-full sm:max-w-xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111113] border-t sm:border border-[#E5E5EA] dark:border-[#222225] overflow-hidden">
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
        <div className="p-4 border-b border-[#E5E5EA] dark:border-[#222225] space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="exercise-picker-title"
                className="text-[16px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]"
              >
                Libreria esercizi
              </h2>
              <p className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
                {filtered.length} di {combinedCatalog.length} esercizi · Ordine A–Z
                {mode === 'browse' ? ' · Tocca per guida o foto' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {/* Hierarchy View Toggle (Category A-Z vs Equipment -> Category -> A-Z) */}
              <div
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-[#E5E5EA] dark:border-[#222225]"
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
                  className={`h-7 px-2 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    effectiveGroupingMode === 'category'
                      ? 'bg-white dark:bg-[#111113] text-[#111113] dark:text-white font-semibold'
                      : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  Per Categoria
                </button>
                <button
                  type="button"
                  onClick={() => setGroupingMode('equipment')}
                  className={`h-7 px-2 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    effectiveGroupingMode === 'equipment'
                      ? 'bg-white dark:bg-[#111113] text-[#111113] dark:text-white font-semibold'
                      : 'text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  Per Attrezzo
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Chiudi libreria esercizi"
                className="h-8 w-8 rounded-lg text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {rowUploadError && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3 py-2 text-[12px] font-medium text-[#DC2626] dark:text-[#EF4444]"
            >
              {rowUploadError}
            </div>
          )}

          {/* Search Input + Quick Custom Exercise Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#6E6E73] dark:text-[#8E8E93] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per nome, muscolo o attrezzo..."
                className="w-full h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-transparent focus:border-[#EA580C] dark:focus:border-[#F97316] pl-9 pr-3 text-[13px] text-[#111113] dark:text-[#FFFFFF] placeholder:text-[#6E6E73]/60 dark:placeholder:text-[#8E8E93]/50 focus:outline-none"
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
                  : 'border border-[#E5E5EA] dark:border-[#222225] text-[#111113] dark:text-[#FFFFFF] hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E]'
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
              className="rounded-xl border border-[#E5E5EA] dark:border-[#222225] p-3 space-y-2.5"
            >
              <div className="text-[12px] font-semibold text-[#111113] dark:text-[#FFFFFF]">
                Nuovo esercizio personalizzato
              </div>
              {errorMsg && (
                <div className="text-[12px] font-medium text-[#DC2626] dark:text-[#EF4444]">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <ExerciseThumbnail
                  name={customName || 'Esercizio'}
                  muscleGroup={customMuscle}
                  equipment={customEquipment}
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
                  placeholder="Nome esercizio (es. Belt Squat, Corsa)"
                  className="flex-1 h-10 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3 text-[13px] text-[#111113] dark:text-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#EA580C] dark:focus:ring-[#F97316]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={customMuscle}
                  onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                  aria-label="Gruppo muscolare principale"
                  className="h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] px-2.5 text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] focus:outline-none"
                >
                  {MUSCLE_GROUPS.map((mg) => (
                    <option key={mg} value={mg}>
                      {formatMuscleGroupLabel(mg)}
                    </option>
                  ))}
                </select>
                <select
                  value={customEquipment}
                  onChange={(e) => setCustomEquipment(e.target.value as EquipmentType)}
                  aria-label="Attrezzo"
                  className="h-9 rounded-lg bg-[#F2F2F7] dark:bg-[#1C1C1E] px-2.5 text-[12px] font-medium text-[#111113] dark:text-[#FFFFFF] focus:outline-none"
                >
                  {EQUIPMENT_TYPES.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              {canManagePhotos && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <input
                    ref={customFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCustomPhotoPick}
                    className="sr-only"
                    aria-label="Carica foto opzionale per nuovo esercizio"
                  />
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#8E8E93]">
                    Foto personalizzata (opzionale)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={customImageProcessing}
                      onClick={() => customFileInputRef.current?.click()}
                      className="h-8 px-2.5 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] bg-white dark:bg-[#111113] text-[11px] font-medium text-[#111113] dark:text-white hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
                        className="h-8 px-2 rounded-lg border border-[#E5E5EA] dark:border-[#2C2C2E] text-[#DC2626] dark:text-[#EF4444] hover:bg-[#F5F5F7] dark:hover:bg-[#1C1C1E] inline-flex items-center justify-center cursor-pointer"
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

          {/* Filter Rows */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(['Tutti', ...MUSCLE_GROUPS] as const).map((group) => {
                const active = muscleFilter === group;
                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setMuscleFilter(group)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EA580C] dark:bg-[#F97316] text-white font-semibold'
                        : 'bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    {group === 'Tutti' ? 'Tutti' : formatMuscleGroupLabel(group)}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(['Tutti', ...EQUIPMENT_TYPES] as const).map((eq) => {
                const active = equipmentFilter === eq;
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => {
                      setEquipmentFilter(eq);
                      if (eq !== 'Tutti') {
                        setGroupingMode('equipment');
                      }
                    }}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111113] dark:bg-white text-white dark:text-[#000000] font-semibold'
                        : 'border border-[#E5E5EA] dark:border-[#222225] text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111113] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    {eq === 'Tutti' ? 'Tutti gli attrezzi' : eq}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable Hierarchically Grouped & Alphabetically Sorted Exercise List */}
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-[13px] text-[#6E6E73] dark:text-[#8E8E93]">
                Nessun esercizio corrisponde ai filtri selezionati.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(muscleFilter !== 'Tutti' || equipmentFilter !== 'Tutti' || search) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setMuscleFilter('Tutti');
                      setEquipmentFilter('Tutti');
                    }}
                    className="h-9 px-3.5 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#111113] dark:text-[#FFFFFF] text-[12px] font-medium cursor-pointer"
                  >
                    Resetta filtri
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
                  className="border-b border-[#E5E5EA] dark:border-[#222225] last:border-b-0"
                >
                  {/* Level 1: Equipment Header */}
                  <div className="sticky top-0 z-20 px-4 py-2 bg-[#F5F5F7] dark:bg-[#18181B] border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF] truncate">
                      {eqGroup.label}
                    </span>
                    <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] tabular-nums shrink-0">
                      {eqGroup.totalCount}
                    </span>
                  </div>

                  {/* Level 2: Muscle Category Sub-Groups (non-empty only) */}
                  {eqGroup.categories.map((catGroup) => (
                    <div key={`${eqGroup.equipment}_${catGroup.muscleGroup}`}>
                      <div className="px-4 py-1.5 bg-white dark:bg-[#111113] border-b border-[#E5E5EA]/80 dark:border-[#222225]/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#EA580C] dark:text-[#F97316]">
                          {catGroup.label}
                        </span>
                        <span className="text-[10px] font-medium text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
                          {catGroup.exercises.length}
                        </span>
                      </div>

                      {/* Level 3: Exercises sorted A -> Z */}
                      <div className="divide-y divide-[#E5E5EA]/70 dark:divide-[#222225]/70">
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
                  className="border-b border-[#E5E5EA] dark:border-[#222225] last:border-b-0"
                >
                  {/* Muscle Category Header */}
                  <div className="sticky top-0 z-10 px-4 py-2 bg-[#F5F5F7] dark:bg-[#18181B] border-b border-[#E5E5EA] dark:border-[#222225] flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tracking-tight text-[#111113] dark:text-[#FFFFFF]">
                      {catGroup.label}
                    </span>
                    <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#8E8E93] tabular-nums">
                      {catGroup.exercises.length}
                    </span>
                  </div>

                  {/* Exercises sorted A -> Z within Category */}
                  <div className="divide-y divide-[#E5E5EA]/70 dark:divide-[#222225]/70">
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
