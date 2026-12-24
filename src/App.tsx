import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { OperationalProtocolSection } from './components/OperationalProtocolSection';
import {
  DownloadSection,
  type ReleaseDownloadPayload,
} from './components/DownloadSection';
import { FaqSection } from './components/FaqSection';
import { CommunitySection } from './components/CommunitySection';
import { Footer } from './components/Footer';
import { ScrollReactiveBackground } from './components/ScrollReactiveBackground';
import {
  FeedbackModal,
  ReleaseDownloadModal,
} from './components/ActionModals';
import { AdminFeedbackView } from './components/AdminFeedbackView';
import KinevalisApp from './kinevalis-app/App';

const THEME_STORAGE_KEY = 'kinevalis_theme_v1';

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Fallback to dark theme
  }
  return 'dark';
}

function isCapacitorNativePlatform(): boolean {
  try {
    return Boolean(
      typeof window !== 'undefined' &&
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
          .Capacitor?.isNativePlatform?.()
    );
  } catch {
    return false;
  }
}

function getCurrentPathname(): string {
  try {
    return window.location.pathname || '/';
  } catch {
    return '/';
  }
}

function isAppPathname(pathname: string): boolean {
  const normalized = pathname.toLowerCase();
  return normalized === '/app' || normalized.startsWith('/app/');
}

function getInitialPathname(): string {
  const current = getCurrentPathname();
  if (isCapacitorNativePlatform() && !isAppPathname(current)) {
    try {
      window.history.replaceState(
        {},
        '',
        `/app${window.location.search}${window.location.hash}`
      );
    } catch {
      // Ignore history API errors inside native WebViews
    }
    return '/app';
  }
  return current;
}

function isAdminQueryActive(pathname: string): boolean {
  try {
    if (isCapacitorNativePlatform() || isAppPathname(pathname)) return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('admin') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const isNativeCapacitor = isCapacitorNativePlatform();
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [pathname, setPathname] = useState<string>(getInitialPathname);
  const [adminView, setAdminView] = useState<boolean>(() =>
    isAdminQueryActive(getInitialPathname())
  );
  const [activeSection, setActiveSection] = useState<string>('home');
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [releasePayload, setReleasePayload] = useState<ReleaseDownloadPayload | null>(
    null
  );

  const isAppRoute = isNativeCapacitor || isAppPathname(pathname);

  // Sync Tailwind .dark class on <html> when viewing website or admin (KinevalisApp owns <html>.dark on /app)
  useEffect(() => {
    if (isAppRoute) return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme, isAppRoute]);

  // Listen for browser back/forward navigation across /, /app, /app/*, and ?admin=1
  useEffect(() => {
    const handlePopState = () => {
      if (isCapacitorNativePlatform()) {
        const nextPath = getCurrentPathname();
        setPathname(isAppPathname(nextPath) ? nextPath : '/app');
        setAdminView(false);
        return;
      }
      const nextPath = getCurrentPathname();
      setPathname(nextPath);
      setAdminView(isAdminQueryActive(nextPath));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Track visible section for header active indicator when on main site
  useEffect(() => {
    if (isAppRoute || adminView) return;
    const sectionIds = ['home', 'download', 'faq', 'community'];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.1, 0.35, 0.6],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isAppRoute, adminView]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const navigateToApp = () => {
    try {
      window.history.pushState({}, '', '/app');
    } catch {
      // Ignore history API errors
    }
    setAdminView(false);
    setPathname('/app');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateToSite = () => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // Ignore history API errors
    }
    setAdminView(false);
    setPathname('/');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openAdminView = () => {
    try {
      window.history.pushState({}, '', '/?admin=1');
    } catch {
      // Ignore history API errors
    }
    setPathname('/');
    setAdminView(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeAdminView = () => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // Ignore history API errors
    }
    setPathname('/');
    setAdminView(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Dedicated full-screen /app route: completely hides website header, navigation, modals, and footer
  if (isAppRoute) {
    return (
      <KinevalisApp
        onReturnToSite={isNativeCapacitor ? undefined : navigateToSite}
      />
    );
  }

  if (adminView) {
    return (
      <AdminFeedbackView
        theme={theme}
        onToggleTheme={toggleTheme}
        onExitToSite={closeAdminView}
      />
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#F5F5F7] text-[#111113] dark:bg-[#000000] dark:text-[#F5F5F7] transition-colors duration-200">
      <ScrollReactiveBackground />

      <Navbar
        theme={theme}
        onToggleTheme={toggleTheme}
        activeSection={activeSection}
        onOpenAdmin={openAdminView}
      />

      <main className="relative z-10">
        <HeroSection onOpenWebApp={navigateToApp} />
        <OperationalProtocolSection />
        <DownloadSection
          onOpenWebApp={navigateToApp}
          onTriggerReleaseDownload={(payload) => setReleasePayload(payload)}
        />
        <FaqSection />
        <CommunitySection onOpenFeedbackModal={() => setFeedbackModalOpen(true)} />
      </main>

      <Footer
        onOpenWebApp={navigateToApp}
        onOpenAdmin={openAdminView}
      />

      <ReleaseDownloadModal
        payload={releasePayload}
        onClose={() => setReleasePayload(null)}
      />

      <FeedbackModal
        open={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
      />
    </div>
  );
}
