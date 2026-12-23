import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Trash2, X } from 'lucide-react';
import type { AppRole } from '../../types/anthropometry';
import type { TrainingCategory } from '../../types/training';
import { compressExerciseImage } from '../../utils/exerciseImages';
import { useExerciseRealPhotos } from '../../utils/exercisePhotoDb';
import {
  supportsExerciseVisualsAndGuides,
  type ResolvedExerciseGuide,
} from '../../utils/exerciseVisuals';
import { ExerciseFallbackTile } from './ExerciseFallbackTile';

type PhaseViewMode = 'both' | 'start' | 'end';
type SourceTab = 'custom' | 'guide';

interface ExerciseGuideModalProps {
  open: boolean;
  guide: ResolvedExerciseGuide;
  category?: TrainingCategory;
  customImageUrl?: string;
  role: AppRole;
  onClose: () => void;
  onSetExerciseImage?: (
    exerciseName: string,
    dataUrl: string | undefined
  ) => { ok: boolean; error?: string };
}

/**
 * Tap-to-Preview Exercise Guide Modal (Forza & Potenza only — Client & Operator).
 * Displays public /exercises/... image or real start (0.jpg) and end (1.jpg) execution photos,
 * Operator custom photo when uploaded, clean unboxed muscle/equipment metadata, 3 concise technical
 * execution guidelines, and Operator-only custom photo upload/removal.
 */
export function ExerciseGuideModal({
  open,
  guide,
  category,
  customImageUrl,
  role,
  onClose,
  onSetExerciseImage,
}: ExerciseGuideModalProps) {
  const isSupported = !category || supportsExerciseVisualsAndGuides(category);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [customImgError, setCustomImgError] = useState(false);
  const [publicImgError, setPublicImgError] = useState(false);
  const [startImgError, setStartImgError] = useState(false);
  const [endImgError, setEndImgError] = useState(false);
  const [phaseView, setPhaseView] = useState<PhaseViewMode>('both');
  const [sourceTab, setSourceTab] = useState<SourceTab>(
    customImageUrl ? 'custom' : 'guide'
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canManagePhoto = role === 'operator' && Boolean(onSetExerciseImage);
  const realPhotos = useExerciseRealPhotos(
    guide.name,
    undefined,
    guide.equipment ?? undefined,
    category
  );

  useEffect(() => {
    setCustomImgError(false);
    setSourceTab(customImageUrl ? 'custom' : 'guide');
  }, [customImageUrl]);

  useEffect(() => {
    setPublicImgError(false);
    setStartImgError(false);
    setEndImgError(false);
    setPhaseView('both');
  }, [guide.name, realPhotos.publicStartUrl, realPhotos.startUrl, realPhotos.endUrl]);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setIsProcessing(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isProcessing, onClose]);

  if (!open || !isSupported || typeof document === 'undefined') return null;

  const hasValidCustomPhoto = Boolean(customImageUrl) && !customImgError;
  const usingPublicStart = Boolean(realPhotos.publicStartUrl) && !publicImgError;
  const resolvedStartUrl = usingPublicStart
    ? realPhotos.publicStartUrl ?? null
    : !startImgError && realPhotos.startUrl
    ? realPhotos.startUrl
    : realPhotos.technicalStartUrl ?? null;
  const resolvedEndUrl =
    !endImgError && realPhotos.endUrl
      ? realPhotos.endUrl
      : realPhotos.technicalEndUrl ?? null;
  const hasStartPhoto = Boolean(resolvedStartUrl);
  const hasEndPhoto = Boolean(resolvedEndUrl);
  const hasAnyRealPhoto = hasStartPhoto || hasEndPhoto;
  const showingCustom = hasValidCustomPhoto && sourceTab === 'custom';
  const handleStartPhotoError = () => {
    if (usingPublicStart) {
      setPublicImgError(true);
    } else {
      setStartImgError(true);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onSetExerciseImage) return;

    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const compressed = await compressExerciseImage(file);
      const res = onSetExerciseImage(guide.name, compressed);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Impossibile salvare la foto esercizio.');
      } else {
        setSourceTab('custom');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Errore durante l’elaborazione della foto.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemovePhoto = () => {
    if (!onSetExerciseImage) return;
    setErrorMsg(null);
    const res = onSetExerciseImage(guide.name, undefined);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Impossibile rimuovere la foto esercizio.');
    } else {
      setSourceTab('guide');
    }
  };

  const cueItems: Array<{ label: string; text: string }> =
    guide.pattern === 'plyo_power'
      ? [
          { label: 'Setup e caricamento eccentrico', text: guide.cues.setup },
          { label: 'Spinta esplosiva e tempo di contatto', text: guide.cues.execution },
          { label: 'Ammortizzazione in atterraggio', text: guide.cues.avoid },
        ]
      : [
          { label: 'Setup e postura', text: guide.cues.setup },
          { label: 'Esecuzione controllata', text: guide.cues.execution },
          { label: 'Errore comune da evitare', text: guide.cues.avoid },
        ];

  const renderPhaseCard = (
    phase: 'start' | 'end',
    stepNum: '1' | '2',
    label: string,
    url: string | null,
    hasPhoto: boolean,
    onError: () => void,
    isExpanded: boolean
  ) => {
    const isSvg = Boolean(url && url.startsWith('data:image/svg+xml'));
    return (
      <div className="flex flex-col gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() =>
            setPhaseView((prev) => (prev === phase ? 'both' : phase))
          }
          aria-label={
            isExpanded
              ? `Torna alla vista affiancata di ${guide.name}`
              : `Ingrandisci ${label} per ${guide.name}`
          }
          className={`w-full ${
            isExpanded ? 'aspect-[4/3]' : 'aspect-square'
          } rounded-xl border border-slate-200/90 dark:border-[#222225] hover:border-[#EA580C]/60 dark:hover:border-[#F97316]/60 bg-[#F5F7FA] dark:bg-[#18181B] overflow-hidden flex items-center justify-center transition-colors cursor-pointer`}
        >
          {hasPhoto && url ? (
            <img
              src={url}
              alt={`${guide.name} — ${label}`}
              referrerPolicy="no-referrer"
              onError={onError}
              className={`h-full w-full ${isSvg ? 'object-contain' : 'object-cover'}`}
            />
          ) : (
            <ExerciseFallbackTile
              name={guide.name}
              equipment={guide.equipment}
              size="md"
              caption="Foto non disponibile"
            />
          )}
        </button>
        <div className="flex items-center justify-between gap-1 px-0.5">
          <span className="text-[11px] font-medium text-slate-800 dark:text-[#FFFFFF] truncate">
            <span className="tabular-nums font-semibold text-orange-800 dark:text-[#F97316] mr-1">
              {stepNum}.
            </span>
            {label}
          </span>
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProcessing) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111113] border-t sm:border border-slate-200/90 dark:border-[#222225] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-4 border-b border-slate-200/90 dark:border-[#222225] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <h2
              id="exercise-guide-title"
              className="text-lg sm:text-xl font-semibold tracking-tight text-slate-800 dark:text-white leading-snug break-words"
            >
              {guide.name}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-relaxed break-words">
              <span className="font-semibold text-orange-800 dark:text-[#F97316]">
                {guide.primaryMuscle}
              </span>
              {guide.secondaryMuscles.length > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{guide.secondaryMuscles.join(', ')}</span>
                </>
              )}
              {guide.equipment && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{guide.equipment}</span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={isProcessing}
            onClick={onClose}
            aria-label="Chiudi guida esercizio"
            className="h-9 w-9 -mr-1.5 -mt-0.5 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X strokeWidth={1.75} className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Source Toggle when both Operator Custom Photo and Real Start/End Photos exist */}
          {hasValidCustomPhoto && hasAnyRealPhoto && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#222225]">
              <button
                type="button"
                onClick={() => setSourceTab('custom')}
                className={`h-8 rounded-[7px] text-[11px] font-semibold transition-colors cursor-pointer ${
                  sourceTab === 'custom'
                    ? 'bg-white dark:bg-[#111113] text-slate-800 dark:text-white border border-slate-200/90 dark:border-[#2C2C2E]'
                    : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Foto personalizzata
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('guide')}
                className={`h-8 rounded-[7px] text-[11px] font-semibold transition-colors cursor-pointer ${
                  sourceTab === 'guide'
                    ? 'bg-white dark:bg-[#111113] text-slate-800 dark:text-white border border-slate-200/90 dark:border-[#2C2C2E]'
                    : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Inizio / Fine
              </button>
            </div>
          )}

          {/* Photo Showcase */}
          {showingCustom ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-[240px] h-[240px] rounded-xl border border-slate-200/90 dark:border-[#222225] bg-[#F5F7FA] dark:bg-[#18181B] overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={customImageUrl}
                  alt={guide.name}
                  referrerPolicy="no-referrer"
                  onError={() => setCustomImgError(true)}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                Foto personalizzata operatore · {guide.patternLabel}
              </div>
            </div>
          ) : hasAnyRealPhoto ? (
            <div className="space-y-2.5">
              {/* Phase View Selector */}
              {hasStartPhoto && hasEndPhoto && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-[#8E8E93]">
                    {guide.patternLabel}
                  </span>
                  <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F5F7FA] dark:bg-[#18181B] border border-slate-200/90 dark:border-[#222225]">
                    {(
                      [
                        { id: 'both', label: 'Affiancate' },
                        { id: 'start', label: '1. Inizio' },
                        { id: 'end', label: '2. Fine' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPhaseView(opt.id)}
                        className={`h-6 px-2 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          phaseView === opt.id
                            ? 'bg-white dark:bg-[#111113] text-slate-800 dark:text-white'
                            : 'text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Side-by-side or Focused Execution Photos */}
              {phaseView === 'both' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {renderPhaseCard(
                    'start',
                    '1',
                    'Posizione iniziale',
                    resolvedStartUrl,
                    hasStartPhoto,
                    handleStartPhotoError,
                    false
                  )}
                  {renderPhaseCard(
                    'end',
                    '2',
                    'Posizione finale',
                    resolvedEndUrl,
                    hasEndPhoto,
                    () => setEndImgError(true),
                    false
                  )}
                </div>
              ) : phaseView === 'start' ? (
                renderPhaseCard(
                  'start',
                  '1',
                  'Posizione iniziale',
                  resolvedStartUrl,
                  hasStartPhoto,
                  handleStartPhotoError,
                  true
                )
              ) : (
                renderPhaseCard(
                  'end',
                  '2',
                  'Posizione finale',
                  resolvedEndUrl,
                  hasEndPhoto,
                  () => setEndImgError(true),
                  true
                )
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/90 dark:border-[#222225] overflow-hidden">
              <ExerciseFallbackTile
                name={guide.name}
                equipment={guide.equipment}
                size="lg"
                caption={
                  realPhotos.isLoading
                    ? 'Caricamento foto di esecuzione...'
                    : 'Foto di esecuzione non disponibile per questa variante o modalità offline.'
                }
              />
            </div>
          )}

          {/* 3 Technical Execution Guidelines */}
          <div className="rounded-xl border border-slate-200/90 dark:border-[#222225] divide-y divide-slate-200/80 dark:divide-[#222225] overflow-hidden">
            {cueItems.map((item, idx) => (
              <div key={item.label} className="px-3.5 py-2.5 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-tight text-slate-800 dark:text-white">
                  <span className="tabular-nums text-orange-800 dark:text-[#F97316]">
                    0{idx + 1}.
                  </span>
                  <span>{item.label}</span>
                </div>
                <p className="text-[12px] leading-relaxed text-slate-600 dark:text-[#8E8E93]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>

          {/* Operator-Only Custom Photo Upload / Remove Controls */}
          {canManagePhoto && (
            <div className="pt-1 space-y-2">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#DC2626]/40 dark:border-[#EF4444]/40 px-3 py-2 text-[12px] font-medium text-red-700 dark:text-[#EF4444]"
                >
                  {errorMsg}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
                aria-label={`Carica foto personalizzata per ${guide.name}`}
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 h-10 px-3.5 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isProcessing
                      ? 'Elaborazione...'
                      : hasValidCustomPhoto
                      ? 'Cambia foto'
                      : 'Carica foto'}
                  </span>
                </button>

                {hasValidCustomPhoto && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleRemovePhoto}
                    className="h-10 px-3.5 rounded-[10px] bg-[#F5F7FA] hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] border border-slate-200/90 dark:border-[#2C2C2E] text-[12px] font-medium text-red-700 dark:text-[#EF4444] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Trash2 strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" />
                    <span>Rimuovi foto</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
