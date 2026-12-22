import { useState, type MouseEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Laptop,
  ShieldCheck,
  Smartphone,
  TabletSmartphone,
} from 'lucide-react';
import { KINEVALIS_CONFIG } from '../config/kinevalis';

export type DownloadPlatform = 'android' | 'ios' | 'desktop';

export interface ReleaseDownloadPayload {
  title: string;
  fileName: string;
  sizeAndArch: string;
  url: string;
  sha256?: string;
}

interface DownloadSectionProps {
  onOpenWebApp: () => void;
  onTriggerReleaseDownload: (payload: ReleaseDownloadPayload) => void;
}

const PLATFORM_TABS: { id: DownloadPlatform; label: string; icon: typeof Smartphone }[] = [
  { id: 'android', label: 'Android', icon: Smartphone },
  { id: 'ios', label: 'iPhone / iPad', icon: TabletSmartphone },
  { id: 'desktop', label: 'PC Windows / macOS', icon: Laptop },
];

function getFullAppUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${KINEVALIS_CONFIG.webAppPath}`;
  }
  return KINEVALIS_CONFIG.webAppPath;
}

export function DownloadSection({
  onOpenWebApp,
  onTriggerReleaseDownload,
}: DownloadSectionProps) {
  const [platform, setPlatform] = useState<DownloadPlatform>('android');
  const [copiedSha, setCopiedSha] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleOpenAppLink = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      onOpenWebApp();
    }
  };

  const handleCopySha = async () => {
    try {
      await navigator.clipboard.writeText(KINEVALIS_CONFIG.android.sha256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      setCopiedSha(false);
    }
  };

  const handleCopyWebUrl = async () => {
    try {
      await navigator.clipboard.writeText(getFullAppUrl());
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <section
      id="download"
      className="py-10 sm:py-20 border-t border-neutral-200/90 dark:border-[#202024]"
    >
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-7 sm:mb-10">
          <div className="max-w-2xl">
            <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-2">
              Download e Installazione · {KINEVALIS_CONFIG.version} · {KINEVALIS_CONFIG.releaseDate}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
              Installa Kinevalis sul tuo dispositivo.
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed">
              Accedi subito a Kinevalis a schermo intero su Android, iPhone e Desktop senza
              procedure complesse. Tutti i dispositivi condividono la stessa sincronizzazione cloud
              in tempo reale protetta dai codici profilo KVO e KVC.
            </p>
          </div>

          {/* Platform Selector Tabs (SimpMusic-style segmented tabs) */}
          <div
            role="tablist"
            aria-label="Seleziona piattaforma di installazione"
            className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs self-start md:self-auto"
          >
            {PLATFORM_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = platform === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlatform(tab.id)}
                  className={`inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    active
                      ? 'bg-[#111113] dark:bg-white text-white dark:text-[#000000]'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-[#111113] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Single-Elevation Platform Panel */}
        <div
          role="tabpanel"
          className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs overflow-hidden"
        >
          {platform === 'android' && (
            <div className="p-6 sm:p-8 lg:p-10">
              {/* Primary PWA Action Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-neutral-200 dark:border-[#222226]">
                <div>
                  <p className="font-mono tabular-nums text-xs text-[#1D4ED8] dark:text-[#60A5FA] mb-1.5">
                    Consigliata · Web App installabile (PWA)
                  </p>
                  <h3 className="text-xl font-semibold text-[#111113] dark:text-white">
                    Installa Kinevalis su Android a schermo intero
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 max-w-2xl leading-relaxed">
                    Apri Kinevalis direttamente in Chrome e aggiungila alla schermata Home: si avvia
                    a schermo intero senza barra del browser, funziona offline e si aggiorna in
                    automatico.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
                    <span className="text-[#111113] dark:text-neutral-200 font-medium">
                      Android 8.0+
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Chrome / Brave / Edge</span>
                    <span aria-hidden="true">·</span>
                    <span>Aggiornamenti automatici</span>
                    <span aria-hidden="true">·</span>
                    <span>Route /app</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
                  <a
                    href="/app"
                    onClick={handleOpenAppLink}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#111113]"
                  >
                    <span>Apri Kinevalis App</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyWebUrl}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-4 h-4 text-[#059669] dark:text-[#10B981]" aria-hidden="true" />
                        <span>Link copiato</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copia link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 3-Step Numbered Android PWA Guide */}
              <div className="py-8 border-b border-neutral-200 dark:border-[#222226]">
                <h4 className="text-sm font-semibold text-[#111113] dark:text-white mb-6">
                  Guida rapida all’installazione su Android
                </h4>
                <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
                  <li className="space-y-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                      01.
                    </span>
                    <h5 className="text-base font-medium text-[#111113] dark:text-white">
                      Apri Kinevalis App in Chrome
                    </h5>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      Premi <span className="text-[#111113] dark:text-neutral-200 font-medium">Apri Kinevalis App</span> per
                      accedere alla route dedicata <span className="font-mono text-xs">/app</span> direttamente dal browser.
                    </p>
                  </li>
                  <li className="space-y-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                      02.
                    </span>
                    <h5 className="text-base font-medium text-[#111113] dark:text-white">
                      Aggiungi alla schermata Home
                    </h5>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      Tocca <span className="text-[#111113] dark:text-neutral-200 font-medium">Installa</span> nel banner superiore
                      oppure apri il menu <span className="font-mono text-xs">⋮</span> di Chrome e seleziona{' '}
                      <span className="text-[#111113] dark:text-neutral-200 font-medium">“Installa app”</span>.
                    </p>
                  </li>
                  <li className="space-y-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                      03.
                    </span>
                    <h5 className="text-base font-medium text-[#111113] dark:text-white">
                      Accedi con codice KVO o KVC
                    </h5>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      Avvia Kinevalis dall’icona sulla Home e inserisci il tuo codice{' '}
                      <span className="font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA]">KVO</span> (Operatore) o{' '}
                      <span className="font-mono text-xs text-[#047857] dark:text-[#34D399]">KVC</span> (Cliente).
                    </p>
                  </li>
                </ol>
              </div>

              {/* Secondary APK Option + SHA-256 Verification */}
              <div className="pt-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#111113] dark:text-white">
                      Preferisci il pacchetto APK standalone?
                    </p>
                    <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {KINEVALIS_CONFIG.android.fileName} · {KINEVALIS_CONFIG.android.size} ·{' '}
                      {KINEVALIS_CONFIG.android.arch} · GitHub Releases
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onTriggerReleaseDownload({
                        title: `Kinevalis per Android (${KINEVALIS_CONFIG.version})`,
                        fileName: KINEVALIS_CONFIG.android.fileName,
                        sizeAndArch: `${KINEVALIS_CONFIG.android.size} · ${KINEVALIS_CONFIG.android.arch}`,
                        url: KINEVALIS_CONFIG.android.downloadUrl,
                        sha256: KINEVALIS_CONFIG.android.sha256,
                      })
                    }
                    className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Scarica Kinevalis.apk ({KINEVALIS_CONFIG.version})</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-neutral-200/80 dark:border-[#1E1E22] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400 min-w-0">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[#047857] dark:text-[#34D399]" aria-hidden="true" />
                    <span className="shrink-0 font-medium text-[#111113] dark:text-neutral-200">
                      SHA-256 APK:
                    </span>
                    <code className="font-mono tabular-nums truncate">
                      {KINEVALIS_CONFIG.android.sha256}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopySha}
                    className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300 hover:text-[#111113] dark:hover:text-white font-medium whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    {copiedSha ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" aria-hidden="true" />
                        <span>Hash copiato</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copia SHA-256</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {platform === 'ios' && (
            <div className="p-6 sm:p-8 lg:p-10">
              {/* Transparent iOS explanation */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-neutral-200 dark:border-[#222226]">
                <div>
                  <p className="font-mono tabular-nums text-xs text-[#047857] dark:text-[#34D399] mb-1.5">
                    iOS / iPadOS · Safari Web App a schermo intero
                  </p>
                  <h3 className="text-xl font-semibold text-[#111113] dark:text-white">
                    Installazione diretta su iPhone e iPad (senza App Store)
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 max-w-2xl leading-relaxed">
                    Su iOS Kinevalis si installa direttamente da Safari come Web App nativa a
                    schermo intero, senza passare dall’App Store. Mantiene l’icona ufficiale sulla
                    Home, il supporto offline e il blocco PIN a 4 cifre.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
                    <span className="text-[#111113] dark:text-neutral-200 font-medium">
                      iOS / iPadOS 15+
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Installazione via Safari</span>
                    <span aria-hidden="true">·</span>
                    <span>Aggiornamenti automatici</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
                  <a
                    href="/app"
                    onClick={handleOpenAppLink}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg text-sm font-medium bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#059669] text-white dark:text-[#000000] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Apri Kinevalis App</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyWebUrl}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-4 h-4 text-[#059669] dark:text-[#10B981]" aria-hidden="true" />
                        <span>Link copiato</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copia link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 3-Step Visual Guide for iOS Safari */}
              <div className="pt-8">
                <h4 className="text-sm font-semibold text-[#111113] dark:text-white mb-6">
                  Guida visiva in 3 passaggi
                </h4>
                <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
                  {/* Step 1 */}
                  <li className="space-y-4">
                    <div className="h-28 rounded-lg border border-neutral-200 dark:border-[#242428] bg-[#F5F5F7] dark:bg-[#08080A] flex items-center justify-center px-4">
                      <svg
                        viewBox="0 0 220 64"
                        className="w-full max-w-[210px] h-auto"
                        aria-hidden="true"
                      >
                        <rect
                          x="4"
                          y="14"
                          width="212"
                          height="36"
                          rx="10"
                          className="fill-white dark:fill-[#141418] stroke-neutral-300 dark:stroke-[#2D2D34]"
                          strokeWidth="1.2"
                        />
                        <circle
                          cx="24"
                          cy="32"
                          r="6"
                          className="fill-none stroke-[#2563EB] dark:stroke-[#60A5FA]"
                          strokeWidth="1.4"
                        />
                        <path
                          d="M24 28.5V32L26.5 34"
                          className="stroke-[#2563EB] dark:stroke-[#60A5FA]"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                        <text
                          x="42"
                          y="36"
                          className="fill-[#111113] dark:fill-neutral-200 text-[11px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          kinevalis /app
                        </text>
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#047857] dark:text-[#34D399]">
                        01.
                      </span>
                      <h5 className="text-base font-medium text-[#111113] dark:text-white">
                        Apri Kinevalis App in Safari
                      </h5>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Tocca <span className="text-[#111113] dark:text-neutral-200 font-medium">Apri Kinevalis App</span>{' '}
                        (percorso <span className="font-mono text-xs">/app</span>) usando{' '}
                        <span className="text-[#111113] dark:text-neutral-200 font-medium">Safari</span> su iPhone o iPad.
                      </p>
                    </div>
                  </li>

                  {/* Step 2 */}
                  <li className="space-y-4">
                    <div className="h-28 rounded-lg border border-neutral-200 dark:border-[#242428] bg-[#F5F5F7] dark:bg-[#08080A] flex items-center justify-center px-4">
                      <svg
                        viewBox="0 0 220 64"
                        className="w-full max-w-[210px] h-auto"
                        aria-hidden="true"
                      >
                        <rect
                          x="4"
                          y="14"
                          width="212"
                          height="36"
                          rx="10"
                          className="fill-white dark:fill-[#141418] stroke-neutral-300 dark:stroke-[#2D2D34]"
                          strokeWidth="1.2"
                        />
                        <path
                          d="M36 32H24M24 32L29 27M24 32L29 37"
                          className="stroke-neutral-400 dark:stroke-neutral-600"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <rect
                          x="92"
                          y="18"
                          width="36"
                          height="28"
                          rx="6"
                          className="fill-[#059669]/15 dark:fill-[#10B981]/20 stroke-[#059669] dark:stroke-[#10B981]"
                          strokeWidth="1.2"
                        />
                        <path
                          d="M110 35V24M110 24L106.5 27.5M110 24L113.5 27.5M104 30V38H116V30"
                          className="stroke-[#059669] dark:stroke-[#34D399]"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                        <rect
                          x="178"
                          y="26"
                          width="12"
                          height="12"
                          rx="2"
                          className="fill-none stroke-neutral-400 dark:stroke-neutral-600"
                          strokeWidth="1.4"
                        />
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#047857] dark:text-[#34D399]">
                        02.
                      </span>
                      <h5 className="text-base font-medium text-[#111113] dark:text-white">
                        Tocca l’icona Condividi in basso
                      </h5>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Premi il pulsante <span className="text-[#111113] dark:text-neutral-200 font-medium">Condividi</span> (il quadrato con la freccia verso l’alto) al centro della barra inferiore di Safari.
                      </p>
                    </div>
                  </li>

                  {/* Step 3 */}
                  <li className="space-y-4">
                    <div className="h-28 rounded-lg border border-neutral-200 dark:border-[#242428] bg-[#F5F5F7] dark:bg-[#08080A] flex items-center justify-center px-4">
                      <svg
                        viewBox="0 0 220 64"
                        className="w-full max-w-[210px] h-auto"
                        aria-hidden="true"
                      >
                        <rect
                          x="4"
                          y="14"
                          width="212"
                          height="36"
                          rx="10"
                          className="fill-white dark:fill-[#141418] stroke-[#059669] dark:stroke-[#10B981]"
                          strokeWidth="1.3"
                        />
                        <text
                          x="18"
                          y="36"
                          className="fill-[#111113] dark:fill-neutral-100 text-[10.5px] font-medium"
                          style={{ fontFamily: 'var(--font-sans)' }}
                        >
                          Aggiungi alla schermata Home
                        </text>
                        <rect
                          x="184"
                          y="23"
                          width="18"
                          height="18"
                          rx="4"
                          className="fill-none stroke-[#059669] dark:stroke-[#34D399]"
                          strokeWidth="1.4"
                        />
                        <path
                          d="M193 28V36M189 32H197"
                          className="stroke-[#059669] dark:stroke-[#34D399]"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#047857] dark:text-[#34D399]">
                        03.
                      </span>
                      <h5 className="text-base font-medium text-[#111113] dark:text-white">
                        Seleziona “Aggiungi alla schermata Home”
                      </h5>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Scorri il menu verso il basso, tocca{' '}
                        <span className="text-[#111113] dark:text-neutral-200 font-medium">
                          “Aggiungi alla schermata Home”
                        </span>{' '}
                        e conferma su <span className="text-[#111113] dark:text-neutral-200 font-medium">Aggiungi</span>.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          )}

          {platform === 'desktop' && (
            <div className="p-6 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                {/* Left: Fullscreen Web App Install via Chrome / Edge / Safari */}
                <div className="lg:col-span-7 pb-8 lg:pb-0 lg:pr-8 border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-[#222226]">
                  <p className="font-mono tabular-nums text-xs text-[#1D4ED8] dark:text-[#60A5FA] mb-1.5">
                    Consigliata per Operatori · Chrome, Edge, Brave o Safari
                  </p>
                  <h3 className="text-xl font-semibold text-[#111113] dark:text-white">
                    Installa come app desktop a schermo intero
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    Ideale per lo studio del coach durante la rilevazione plicometrica ISAK e la
                    compilazione delle schede: si avvia in una finestra dedicata senza schede del
                    browser e resta sempre aggiornata.
                  </p>

                  <ol className="mt-6 space-y-4">
                    <li className="flex items-baseline gap-3">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                        01.
                      </span>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Apri <span className="text-[#111113] dark:text-neutral-200 font-medium">Kinevalis App</span>{' '}
                        (<span className="font-mono text-xs">/app</span>) utilizzando{' '}
                        <span className="text-[#111113] dark:text-neutral-200 font-medium">
                          Google Chrome
                        </span>
                        ,{' '}
                        <span className="text-[#111113] dark:text-neutral-200 font-medium">
                          Microsoft Edge
                        </span>{' '}
                        o <span className="text-[#111113] dark:text-neutral-200 font-medium">Safari</span>.
                      </p>
                    </li>
                    <li className="flex items-baseline gap-3">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                        02.
                      </span>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Fai clic sull’icona{' '}
                        <span className="text-[#111113] dark:text-neutral-200 font-medium">
                          Installa Kinevalis
                        </span>{' '}
                        sul lato destro della barra degli indirizzi (su macOS Safari: <em>File → Aggiungi al Dock</em>).
                      </p>
                    </li>
                    <li className="flex items-baseline gap-3">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
                        03.
                      </span>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Conferma per fissare Kinevalis sul Desktop, nella Barra delle applicazioni o
                        nel Dock di macOS.
                      </p>
                    </li>
                  </ol>

                  <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                    <a
                      href="/app"
                      onClick={handleOpenAppLink}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg text-sm font-medium bg-[#111113] dark:bg-white text-white dark:text-[#000000] hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Apri Kinevalis App</span>
                      <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyWebUrl}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-4 h-4 text-[#059669] dark:text-[#10B981]" aria-hidden="true" />
                          <span>Link copiato</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          <span>Copia link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right: Standalone Desktop Installers */}
                <div className="lg:col-span-5 flex flex-col justify-between">
                  <div>
                    <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                      Pacchetti offline · {KINEVALIS_CONFIG.version}
                    </p>
                    <h4 className="text-lg font-semibold text-[#111113] dark:text-white">
                      Scarica il pacchetto desktop
                    </h4>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                      Preferisci un installer tradizionale per postazioni fisse? Scegli il pacchetto
                      per il tuo sistema operativo.
                    </p>

                    <div className="mt-6 divide-y divide-neutral-200 dark:divide-[#222226] border-y border-neutral-200 dark:border-[#222226]">
                      <div className="py-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111113] dark:text-white">
                            Windows Installer (.exe)
                          </p>
                          <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {KINEVALIS_CONFIG.desktop.windowsMeta}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onTriggerReleaseDownload({
                              title: `Kinevalis per Windows (${KINEVALIS_CONFIG.version})`,
                              fileName: KINEVALIS_CONFIG.desktop.windowsFileName,
                              sizeAndArch: KINEVALIS_CONFIG.desktop.windowsMeta,
                              url: KINEVALIS_CONFIG.desktop.windowsUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Scarica</span>
                        </button>
                      </div>

                      <div className="py-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111113] dark:text-white">
                            macOS Universal (.dmg)
                          </p>
                          <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {KINEVALIS_CONFIG.desktop.macosMeta}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onTriggerReleaseDownload({
                              title: `Kinevalis per macOS (${KINEVALIS_CONFIG.version})`,
                              fileName: KINEVALIS_CONFIG.desktop.macosFileName,
                              sizeAndArch: KINEVALIS_CONFIG.desktop.macosMeta,
                              url: KINEVALIS_CONFIG.desktop.macosUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium border border-neutral-300 dark:border-[#2A2A30] text-[#111113] dark:text-neutral-200 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Scarica</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-5">
                    Tutte le build desktop condividono la stessa sincronizzazione crittografata
                    KVO / KVC con Android e iOS.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
