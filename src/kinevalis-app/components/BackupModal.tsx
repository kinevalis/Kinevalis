import React, { useRef, useState } from 'react';
import { Check, Download, Upload, X } from 'lucide-react';
import type { PerfTrackAppState } from '../types/anthropometry';
import type { ExerciseImageMap } from '../types/training';
import {
  downloadBackupJson,
  parseBackupJson,
  type ParsedBackupResult,
} from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  appState: PerfTrackAppState;
  exerciseImages?: ExerciseImageMap;
  onImportReplace: (parsed: ParsedBackupResult) => void;
  onImportMerge: (parsed: ParsedBackupResult) => void;
}

export function BackupModal({
  open,
  onClose,
  appState,
  exerciseImages,
  onImportReplace,
  onImportMerge,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    filename: string;
    parsed: ParsedBackupResult;
  } | null>(null);

  if (!open) return null;

  const totalMeasurements = appState.clients.reduce(
    (sum, c) => sum + c.measurements.length,
    0
  );

  const handleExport = () => {
    setErrorMessage(null);
    const filename = downloadBackupJson(appState, exerciseImages);
    setStatusMessage(`Backup esportato: ${filename}`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      setPendingImport({
        filename: file.name,
        parsed,
      });
    } catch (err) {
      setPendingImport(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Impossibile leggere il file selezionato.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const applyReplace = () => {
    if (!pendingImport) return;
    onImportReplace(pendingImport.parsed);
    setStatusMessage(
      `Ripristinate ${pendingImport.parsed.totalMeasurements} rilevazioni dal backup.`
    );
    setPendingImport(null);
  };

  const applyMerge = () => {
    if (!pendingImport) return;
    onImportMerge(pendingImport.parsed);
    setStatusMessage(
      `Dati uniti con ${pendingImport.parsed.totalMeasurements} rilevazioni dal backup.`
    );
    setPendingImport(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111113] border-t sm:border border-slate-200/90 dark:border-[#222225] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200/90 dark:border-[#222225] flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2
              id="backup-modal-title"
              className="text-lg font-semibold tracking-tight text-slate-800 dark:text-[#FFFFFF] leading-snug break-words"
            >
              Backup Dati (JSON)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E8E93] leading-relaxed mt-1">
              Esporta o ripristina profili, rilevazioni, schede e allenamenti.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello backup"
            className="h-8 w-8 -mr-1 -mt-0.5 rounded-lg text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="divide-y divide-slate-200/80 dark:divide-[#222225]">
          {/* Feedback */}
          {(statusMessage || errorMessage) && (
            <div className="px-4 sm:px-5 py-3">
              {statusMessage && (
                <div className="text-xs font-medium text-emerald-700 dark:text-[#10B981] flex items-center gap-2 leading-relaxed">
                  <Check className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span>{statusMessage}</span>
                </div>
              )}
              {errorMessage && (
                <div className="text-xs font-medium text-red-700 dark:text-[#EF4444] leading-relaxed">
                  {errorMessage}
                </div>
              )}
            </div>
          )}

          {/* Export Section */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-600 dark:text-[#8E8E93]">
              <span>Archivio locale</span>
              <span className="tabular-nums font-medium text-slate-800 dark:text-[#FFFFFF] sm:text-right">
                {appState.clients.length}{' '}
                {appState.clients.length === 1 ? 'cliente' : 'clienti'} · {totalMeasurements}{' '}
                {totalMeasurements === 1 ? 'misura' : 'misure'} ·{' '}
                {appState.clients.reduce((s, c) => s + c.workoutSessions.length, 0)} allen.
              </span>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="w-full h-10 rounded-[10px] bg-slate-800 hover:bg-slate-700 dark:bg-white dark:hover:bg-[#E5E5EA] text-white dark:text-[#000000] font-semibold text-[13px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              <span>Esporta Backup JSON</span>
            </button>
          </div>

          {/* Import Section */}
          <div className="p-5 space-y-3">
            <div className="text-[12px] text-slate-600 dark:text-[#8E8E93]">
              Ripristina da un file esportato in precedenza
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-10 rounded-[10px] bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#1C1C1E] dark:hover:bg-[#2C2C2E] text-slate-800 dark:text-[#FFFFFF] font-medium text-[13px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" strokeWidth={1.75} />
              <span>Seleziona file JSON</span>
            </button>

            {pendingImport && (
              <div className="pt-3 border-t border-slate-200/90 dark:border-[#222225] space-y-2.5">
                <div className="text-[12px] text-slate-600 dark:text-[#8E8E93]">
                  File pronto:{' '}
                  <strong className="text-slate-800 dark:text-[#FFFFFF]">
                    {pendingImport.filename}
                  </strong>{' '}
                  (
                  {pendingImport.parsed.kind === 'v2' && (
                    <>
                      <span className="tabular-nums">{pendingImport.parsed.clients.length}</span>{' '}
                      clienti,{' '}
                    </>
                  )}
                  <span className="tabular-nums">{pendingImport.parsed.totalMeasurements}</span>{' '}
                  rilevazioni)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={applyMerge}
                    className="h-9 rounded-[8px] border border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] text-[12px] font-semibold transition-colors cursor-pointer"
                  >
                    Unisci ai dati
                  </button>
                  <button
                    type="button"
                    onClick={applyReplace}
                    className="h-9 rounded-[8px] bg-[#DC2626] dark:bg-[#EF4444] text-white text-[12px] font-semibold transition-colors cursor-pointer"
                  >
                    Sostituisci tutto
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
