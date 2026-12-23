import { lazy, Suspense, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import {
  DownloadSection,
  type ReleaseDownloadPayload,
} from './components/DownloadSection';
import { FaqSection } from './components/FaqSection';
import { CommunitySection } from './components/CommunitySection';
import { Footer } from './components/Footer';
import {
  FeedbackModal,
  ReleaseDownloadModal,
} from './components/ActionModals';
import { AdminFeedbackView } from './components/AdminFeedbackView';

const KinevalisApp = lazy(() => import('./kinevalis-app/App'));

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

function isAppRouteActive(): boolean {
  try {
    const path = window.location.pathname;
    return path === '/app' || path.startsWith('/app/');
  } catch {
    return false;
  }
}

function isAdminQueryActive(): boolean {
  try {
    if (isAppRouteActive()) return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('admin') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [appRoute, setAppRoute] = useState<boolean>(isAppRouteActive);
  const [adminView, setAdminView] = useState<boolean>(isAdminQueryActive);
  const [activeSection, setActiveSection] = useState<string>('home');
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [releasePayload, setReleasePayload] = useState<ReleaseDownloadPayload | null>(
    null
  );

  // Sync Tailwind .dark class on <html> when viewing website or admin (KinevalisApp owns <html>.dark on /app)
  useEffect(() => {
    if (appRoute) return;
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
  }, [theme, appRoute]);

  // Listen for browser back/forward navigation across /, /app, and ?admin=1
  useEffect(() => {
    const handlePopState = () => {
      const nextIsApp = isAppRouteActive();
      setAppRoute(nextIsApp);
      setAdminView(nextIsApp ? false : isAdminQueryActive());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Track visible section for header active indicator when on main site
  useEffect(() => {
    if (appRoute || adminView) return;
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
  }, [appRoute, adminView]);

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
    setAppRoute(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateToSite = () => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // Ignore history API errors
    }
    setAppRoute(false);
    setAdminView(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openAdminView = () => {
    try {
      window.history.pushState({}, '', '/?admin=1');
    } catch {
      // Ignore history API errors
    }
    setAppRoute(false);
    setAdminView(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeAdminView = () => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // Ignore history API errors
    }
    setAdminView(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Dedicated full-screen /app route (completely hides site header, nav, modals, and footer)
  if (appRoute) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col items-center justify-center gap-3 px-4">
            <span className="text-[15px] font-semibold tracking-[0.18em]">KINEVALIS</span>
            <span className="text-[12px] text-[#8E8E93]">Caricamento applicazione...</span>
          </div>
        }
      >
        <KinevalisApp onReturnToSite={navigateToSite} />
      </Suspense>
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
    <div className="min-h-screen bg-[#F5F5F7] text-[#111113] dark:bg-[#000000] dark:text-[#F5F5F7] transition-colors duration-200">
      <Navbar
        theme={theme}
        onToggleTheme={toggleTheme}
        activeSection={activeSection}
        onOpenWebApp={navigateToApp}
      />

      <main>
        <HeroSection onOpenWebApp={navigateToApp} />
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
