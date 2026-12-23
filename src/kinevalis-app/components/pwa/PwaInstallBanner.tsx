import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'kinevalis_pwa_banner_dismissed_v1';

type MobilePlatform = 'ios' | 'android' | null;

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return true;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return mediaStandalone || iosStandalone;
}

function detectMobilePlatform(): MobilePlatform {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return null;
}

export function PwaInstallBanner() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    detectStandaloneMode()
  );
  const [platform] = useState<MobilePlatform>(() => detectMobilePlatform());
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;

    const handleDisplayChange = () => {
      setIsStandalone(detectStandaloneMode());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    media?.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      media?.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  if (isStandalone || dismissed || !platform) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsStandalone(true);
      }
      setDeferredPrompt(null);
    } catch {
      // Ignore prompt cancellation errors
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Installazione App Kinevalis"
      className="w-full pt-safe bg-[#FFFFFF] dark:bg-[#111113] border-b border-slate-200/90 dark:border-[#222225] text-slate-800 dark:text-[#FFFFFF]"
    >
      <div className="w-full max-w-[1600px] mx-auto px-3.5 sm:px-6 lg:px-10 py-2.5 flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-md bg-[#F5F7FA] dark:bg-[#1C1C1E] border border-slate-200/90 dark:border-[#222225] flex items-center justify-center text-slate-800 dark:text-[#FFFFFF] shrink-0">
            {platform === 'ios' ? (
              <Share strokeWidth={1.75} className="w-3.5 h-3.5" />
            ) : (
              <Download strokeWidth={1.75} className="w-3.5 h-3.5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold leading-tight truncate">
              Installa Kinevalis a schermo intero
            </p>
            <p className="text-[11px] text-slate-600 dark:text-[#8E8E93] leading-snug">
              {platform === 'ios'
                ? 'Tocca Condividi → Aggiungi alla schermata Home'
                : deferredPrompt
                ? 'Accesso rapido offline dalla schermata Home'
                : 'Menu (⋮) → Aggiungi a schermata Home'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {platform === 'android' && deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="h-7 px-2.5 rounded-md bg-slate-800 dark:bg-[#FFFFFF] text-[#FFFFFF] dark:text-[#000000] text-[11px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {installing ? '...' : 'Installa'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Chiudi avviso installazione"
            className="h-7 w-7 rounded-md text-slate-600 dark:text-[#8E8E93] hover:text-slate-900 dark:hover:text-[#FFFFFF] hover:bg-slate-100/90 dark:hover:bg-[#1C1C1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X strokeWidth={1.75} className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
