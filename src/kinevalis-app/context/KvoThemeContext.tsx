import React, { createContext, useContext, useEffect, useMemo } from 'react';
import type { ThemeMode } from '../types/anthropometry';

export type KvoSection = 'home' | 'valutazione' | 'allenamento' | 'nutrizione';

export interface KvoPaletteTokens {
  pageBg: string;
  cardBg: string;
  cardBorder: string;
  subBg: string;
  subElevatedBg: string;
  subBorder: string;
  textPrimary: string;
  textSecondary: string;
  valutazione: string;
  valutazioneSoft: string;
  valutazioneBorder: string;
  allenamento: string;
  allenamentoSoft: string;
  allenamentoBorder: string;
  nutrizione: string;
  nutrizioneSoft: string;
  nutrizioneBorder: string;
  /** High-contrast foreground text when placed on top of a solid thematic button */
  onSolidAccent: string;
}

export const KVO_PALETTE: Record<ThemeMode, KvoPaletteTokens> = {
  dark: {
    pageBg: '#0B192C',
    cardBg: '#15263F',
    cardBorder: '#243B5C',
    subBg: '#1F3554',
    subElevatedBg: '#274166',
    subBorder: '#243B5C',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    valutazione: '#38BDF8',
    valutazioneSoft: 'rgba(56, 189, 248, 0.14)',
    valutazioneBorder: 'rgba(56, 189, 248, 0.55)',
    allenamento: '#FB923C',
    allenamentoSoft: 'rgba(251, 146, 60, 0.14)',
    allenamentoBorder: 'rgba(251, 146, 60, 0.55)',
    nutrizione: '#34D399',
    nutrizioneSoft: 'rgba(52, 211, 153, 0.14)',
    nutrizioneBorder: 'rgba(52, 211, 153, 0.55)',
    onSolidAccent: '#0B192C',
  },
  light: {
    pageBg: '#E4DFD7',
    cardBg: '#F2EFE9',
    cardBorder: '#CFC7BA',
    subBg: '#D8D1C6',
    subElevatedBg: '#CEC6B9',
    subBorder: '#CFC7BA',
    textPrimary: '#0B192C',
    textSecondary: '#475569',
    valutazione: '#0369A1',
    valutazioneSoft: 'rgba(3, 105, 161, 0.14)',
    valutazioneBorder: 'rgba(3, 105, 161, 0.55)',
    allenamento: '#C2410C',
    allenamentoSoft: 'rgba(194, 65, 12, 0.14)',
    allenamentoBorder: 'rgba(194, 65, 12, 0.55)',
    nutrizione: '#047857',
    nutrizioneSoft: 'rgba(4, 120, 87, 0.14)',
    nutrizioneBorder: 'rgba(4, 120, 87, 0.55)',
    onSolidAccent: '#F2EFE9',
  },
};

export interface KvoThemeContextValue {
  /** True strictly when viewing a KVC Client Profile (in either Client View or Operator Dashboard) */
  isKvoTheme: boolean;
  activeSection: KvoSection;
  theme: ThemeMode;
  palette: KvoPaletteTokens;
}

const DEFAULT_VALUE: KvoThemeContextValue = {
  isKvoTheme: false,
  activeSection: 'home',
  theme: 'dark',
  palette: KVO_PALETTE.dark,
};

const KvoThemeContext = createContext<KvoThemeContextValue>(DEFAULT_VALUE);

interface KvoThemeProviderProps {
  enabled: boolean;
  activeSection: KvoSection;
  theme: ThemeMode;
  children: React.ReactNode;
}

/**
 * Isolates the Navy / Sand-Taupe palette via `data-kvo-theme="active"` on `<html>`
 * strictly when viewing a KVC Client Profile (both when a client logs in directly
 * and when an operator opens a KVC client's profile from the dashboard), while
 * keeping the Operator Personal Profile (KVO) and the landing site on the standard palette.
 */
export function KvoThemeProvider({
  enabled,
  activeSection,
  theme,
  children,
}: KvoThemeProviderProps) {
  useEffect(() => {
    const root = document.documentElement;
    const metaTheme = document.querySelector('meta[name="theme-color"]');

    if (enabled) {
      root.dataset.kvoTheme = 'active';
      root.dataset.kvoSection = activeSection;
      if (metaTheme) {
        metaTheme.setAttribute(
          'content',
          theme === 'dark' ? KVO_PALETTE.dark.pageBg : KVO_PALETTE.light.pageBg
        );
      }
    } else {
      delete root.dataset.kvoTheme;
      delete root.dataset.kvoSection;
      if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#F5F7FA');
      }
    }

    return () => {
      delete root.dataset.kvoTheme;
      delete root.dataset.kvoSection;
      if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#F5F7FA');
      }
    };
  }, [enabled, activeSection, theme]);

  const value = useMemo<KvoThemeContextValue>(
    () => ({
      isKvoTheme: enabled,
      activeSection,
      theme,
      palette: KVO_PALETTE[theme],
    }),
    [enabled, activeSection, theme]
  );

  return (
    <KvoThemeContext.Provider value={value}>{children}</KvoThemeContext.Provider>
  );
}

export function useKvoTheme(): KvoThemeContextValue {
  return useContext(KvoThemeContext);
}
