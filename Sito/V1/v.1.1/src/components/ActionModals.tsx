import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Copy, Download, ShieldCheck, X } from 'lucide-react';
import { KINEVALIS_CONFIG } from '../config/kinevalis';
import { createFeedbackSubmission } from '../services/feedbackStore';
import type { ReleaseDownloadPayload } from './DownloadSection';

interface WebAppModalProps {
  open: boolean;
  onClose: () => void;
}

export function WebAppModal({ open, onClose }: WebAppModalProps) {
  const [role, setRole] = useState<'operator' | 'client'>('operator');
  const [accessCode, setAccessCode] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const prefix = role === 'operator' ? 'KVO' : 'KVC';
  const cleanedCode = accessCode.trim().toUpperCase();
  const targetUrl = cleanedCode
    ? `${KINEVALIS_CONFIG.webAppUrl}/?code=${encodeURIComponent(cleanedCode)}`
    : `${KINEVALIS_CONFIG.webAppUrl}/?role=${role}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="webapp-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-[#222226]">
          <div>
            <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
              Web App · {KINEVALIS_CONFIG.version}
            </p>
            <h3
              id="webapp-modal-title"
              className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5"
            >
              Apri Kinevalis Web App
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-neutral-500 hover:text-[#111113] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Seleziona l’area di ingresso
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('operator')}
                className={`h-11 px-3 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                  role === 'operator'
                    ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1D4ED8] dark:text-[#60A5FA]'
                    : 'border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                }`}
              >
                Operatore (KVO)
              </button>
              <button
                type="button"
                onClick={() => setRole('client')}
                className={`h-11 px-3 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                  role === 'client'
                    ? 'border-[#059669] bg-[#059669]/10 text-[#047857] dark:text-[#34D399]'
                    : 'border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                }`}
              >
                Cliente (KVC)
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-code-input"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Codice {prefix} (opzionale)
            </label>
            <input
              id="quick-code-input"
              type="text"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder={`Es. ${prefix}-8421`}
              className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] font-mono tabular-nums text-sm uppercase text-[#111113] dark:text-white placeholder:normal-case placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="pt-2 flex items-center gap-2.5">
            <a
              href={targetUrl}
              target="_blank"
              rel="noreferrer"
              className={`flex-1 h-11 inline-flex items-center justify-center gap-2 px-4 rounded-lg text-sm font-medium text-white transition-colors ${
                role === 'operator'
                  ? 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                  : 'bg-[#059669] hover:bg-[#047857]'
              }`}
            >
              <span>Avvia Web App</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleCopyLink}
              className="h-11 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#26262B] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-600 cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Copiato</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copia URL</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ReleaseDownloadModalProps {
  payload: ReleaseDownloadPayload | null;
  onClose: () => void;
}

export function ReleaseDownloadModal({ payload, onClose }: ReleaseDownloadModalProps) {
  const [copiedSha, setCopiedSha] = useState(false);

  useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload, onClose]);

  if (!payload) return null;

  const handleCopySha = async () => {
    if (!payload.sha256) return;
    try {
      await navigator.clipboard.writeText(payload.sha256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      setCopiedSha(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-[#222226]">
          <div>
            <p className="font-mono tabular-nums text-xs text-[#1D4ED8] dark:text-[#60A5FA]">
              GitHub Releases · {KINEVALIS_CONFIG.version}
            </p>
            <h3
              id="download-modal-title"
              className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5"
            >
              {payload.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-neutral-500 hover:text-[#111113] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="space-y-1 text-sm">
            <p className="font-mono text-xs text-neutral-500 dark:text-neutral-400">File pacchetto</p>
            <p className="font-mono tabular-nums text-sm font-medium text-[#111113] dark:text-white break-all">
              {payload.fileName}
            </p>
            <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
              {payload.sizeAndArch}
            </p>
          </div>

          {payload.sha256 && (
            <div className="pt-3 border-t border-neutral-200 dark:border-[#222226] space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#111113] dark:text-neutral-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" />
                  <span>Verifica SHA-256</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopySha}
                  className="text-neutral-500 hover:text-[#111113] dark:hover:text-white font-medium cursor-pointer"
                >
                  {copiedSha ? 'Copiato' : 'Copia'}
                </button>
              </div>
              <code className="block font-mono tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400 break-all">
                {payload.sha256}
              </code>
            </div>
          )}

          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Il collegamento punta all’URL configurabile di GitHub Releases (<span className="font-mono">src/config/kinevalis.ts</span>) così da poter aggiornare la build in un solo punto.
          </p>

          <div className="pt-1 flex items-center gap-2.5">
            <a
              href={payload.url}
              target="_blank"
              rel="noreferrer"
              className="flex-1 h-11 inline-flex items-center justify-center gap-2 px-4 rounded-lg text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Scarica da GitHub</span>
            </a>
            <a
              href={KINEVALIS_CONFIG.releasesBaseUrl}
              target="_blank"
              rel="noreferrer"
              className="h-11 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#26262B] text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-600 whitespace-nowrap"
            >
              <span>Note release</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
}

const APP_SECTIONS = [
  'Antropometria ISAK',
  'Dispendio Energetico LARN / 24h',
  'Schede Allenamento',
  'Diario Alimentare',
  'Daily Wellness e PIN',
  'Download / Installazione',
  'Altro / Generale',
] as const;

export function FeedbackModal({ open, onClose }: FeedbackModalProps) {
  const [category, setCategory] = useState<
    'Segnalazione Bug' | 'Proposta Funzionalità' | 'Feedback Generale'
  >('Segnalazione Bug');
  const [role, setRole] = useState<'Operatore' | 'Cliente' | 'Visitatore'>('Operatore');
  const [platform, setPlatform] = useState('Android (APK)');
  const [section, setSection] = useState<string>(APP_SECTIONS[0]);
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedTitle = summary.trim();
    if (cleanedTitle.length < 4) {
      setError('Inserisci un titolo sintetico di almeno 4 caratteri.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await createFeedbackSubmission({
        category,
        role,
        title: cleanedTitle,
        description: details.trim() || cleanedTitle,
        contact: contact.trim(),
        platform: category === 'Segnalazione Bug' ? platform : '',
        section: category !== 'Feedback Generale' ? section : '',
      });
      setSent(true);
    } catch {
      setError('Errore durante il salvataggio della segnalazione. Riprova.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setSent(false);
    setSummary('');
    setDetails('');
    setContact('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-[#26262B] bg-white dark:bg-[#111113] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-[#222226]">
          <div>
            <p className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
              Community · Feedback
            </p>
            <h3
              id="feedback-modal-title"
              className="text-lg font-semibold text-[#111113] dark:text-white mt-0.5"
            >
              Segnala un problema o proponi una funzione
            </h3>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Chiudi finestra"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-neutral-500 hover:text-[#111113] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-2.5 text-sm text-[#047857] dark:text-[#34D399]">
              <Check className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                Segnalazione registrata correttamente nell’archivio Kinevalis. Puoi anche seguirne
                lo stato aprendo una issue su GitHub.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetAndClose}
                className="flex-1 h-10 rounded-lg text-sm font-medium bg-[#111113] dark:bg-white text-white dark:text-[#000000] cursor-pointer"
              >
                Chiudi
              </button>
              <a
                href={KINEVALIS_CONFIG.community.githubIssuesUrl}
                target="_blank"
                rel="noreferrer"
                className="h-10 px-4 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#26262B] text-neutral-700 dark:text-neutral-300"
              >
                <span>GitHub Issues</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                ['Segnalazione Bug', 'Proposta Funzionalità', 'Feedback Generale'] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-10 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer truncate ${
                    category === cat
                      ? 'border-[#111113] dark:border-white bg-[#111113] dark:bg-white text-white dark:text-[#000000]'
                      : 'border-neutral-200 dark:border-[#26262B] text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  {cat === 'Segnalazione Bug'
                    ? 'Bug'
                    : cat === 'Proposta Funzionalità'
                      ? 'Funzionalità'
                      : 'Generale'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="feedback-role"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Ruolo
                </label>
                <select
                  id="feedback-role"
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as 'Operatore' | 'Cliente' | 'Visitatore')
                  }
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white"
                >
                  <option value="Operatore">Operatore</option>
                  <option value="Cliente">Cliente</option>
                  <option value="Visitatore">Visitatore</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="feedback-contact"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Contatto o Codice KVO/KVC (opzionale)
                </label>
                <input
                  id="feedback-contact"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Es. KVO-8421 o email"
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white"
                />
              </div>
            </div>

            {category !== 'Feedback Generale' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {category === 'Segnalazione Bug' && (
                  <div>
                    <label
                      htmlFor="feedback-platform"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Piattaforma
                    </label>
                    <select
                      id="feedback-platform"
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white"
                    >
                      <option value="Android (APK)">Android (APK)</option>
                      <option value="iPhone / iPad (iOS Safari)">
                        iPhone / iPad (iOS Safari)
                      </option>
                      <option value="PC Windows / macOS">PC Windows / macOS</option>
                    </select>
                  </div>
                )}

                <div className={category === 'Segnalazione Bug' ? '' : 'sm:col-span-2'}>
                  <label
                    htmlFor="feedback-section"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Sezione dell’app
                  </label>
                  <select
                    id="feedback-section"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white"
                  >
                    {APP_SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="feedback-summary"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Titolo *
              </label>
              <input
                id="feedback-summary"
                type="text"
                required
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={
                  category === 'Segnalazione Bug'
                    ? 'Es. Timer recupero non suona in background'
                    : category === 'Proposta Funzionalità'
                      ? 'Es. Esportazione PDF report antropometrico ISAK'
                      : 'Es. Esperienza con il diario alimentare'
                }
                className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="feedback-details"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Descrizione
              </label>
              <textarea
                id="feedback-details"
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Descrivi il contesto o i passaggi utili..."
                className="w-full p-3 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white resize-none"
              />
            </div>

            {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

            <div className="pt-1 flex items-center justify-between gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="h-10 px-5 rounded-lg text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white cursor-pointer"
              >
                {submitting ? 'Invio in corso...' : 'Invia segnalazione'}
              </button>
              <a
                href={KINEVALIS_CONFIG.community.githubIssuesUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-[#111113] dark:hover:text-white"
              >
                <span>Apri su GitHub</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
