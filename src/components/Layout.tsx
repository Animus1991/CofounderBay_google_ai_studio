import { Suspense, useEffect, useRef, useState } from 'react';
import { Menu, Check, ChevronDown, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { OptionalWidgetBoundary, RouteErrorBoundary } from './ErrorBoundary';
import { lazyPage } from '../lib/lazyPage';

// The assistant panel (and the operator behind it) is its own chunk: the frame
// paints without it, and it loads straight after. Requests sent before it is
// ready wait in lib/assistantBus.
const ChatWidget = lazyPage('ChatWidget', () => import('./ChatWidget'));
import { Both } from '../lib/both';
import { LanguageToggle, useLanguage, useT } from '../lib/language';
import Sidebar from './layout/Sidebar';
import Tooltip from './ui/Tooltip';
import { useAuth } from '../App';
import { UserRole } from '../types';
import { useUIStore, PaletteTheme } from '../stores/useUIStore';
import SaveSafetyGuard from './SaveSafetyGuard';
import { OutreachWatcher } from './OutreachWatcher';
import { pageContext } from '../lib/pageRegistry';
import { openAssistant } from '../lib/assistantBus';
import { useFollowUpAlerts } from '../lib/followUpAlerts';
import MobileTabBar from './layout/MobileTabBar';
import ProfileProgressBar from './layout/ProfileProgressBar';

const PALETTES: { id: PaletteTheme; labelEn: string; labelEl: string; dot: string }[] = [
  { id: 'stone', labelEn: 'Comfort Stone', labelEl: 'Πέτρα', dot: 'bg-stone-800' },
  { id: 'dark', labelEn: 'Dark Obsidian', labelEl: 'Σκοτεινό', dot: 'bg-indigo-500' },
  { id: 'cyan', labelEn: 'Cyan Pulse', labelEl: 'Κυανό', dot: 'bg-cyan-500' },
  { id: 'mint', labelEn: 'Mint Catalyst', labelEl: 'Μέντα', dot: 'bg-emerald-600' },
  { id: 'apricot', labelEn: 'Apricot Warmth', labelEl: 'Βερίκοκο', dot: 'bg-orange-500' },
  { id: 'lilac', labelEn: 'Lilac Vision', labelEl: 'Λιλά', dot: 'bg-purple-500' },
  { id: 'burgundy', labelEn: 'Burgundy Velvet', labelEl: 'Μπορντό', dot: 'bg-[#853341]' },
];

function ThemePalettePicker({
  paletteTheme,
  setPaletteTheme,
}: {
  paletteTheme: PaletteTheme;
  setPaletteTheme: (theme: PaletteTheme) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activePalette = PALETTES.find((p) => p.id === paletteTheme) || PALETTES[0]!;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        data-ui="button"
        data-chrome="theme"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t(`Theme: ${activePalette.labelEn}`, `Θέμα: ${activePalette.labelEl}`)}
        title={t(`Theme: ${activePalette.labelEn}`, `Θέμα: ${activePalette.labelEl}`)}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-900 transition-colors"
      >
        <span
          className={`w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-white/50 ${activePalette.dot}`}
        />
        <ChevronDown
          className={`theme-chrome-chevron w-3 h-3 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('Themes', 'Θέματα')}
          className="absolute right-0 top-full mt-1.5 z-[120] w-56 rounded-xl bg-white p-2 shadow-xl ring-1 ring-stone-900/5"
        >
          <div className="px-2 pb-1.5 text-xs font-medium text-stone-500">
            {t('Theme', 'Θέμα')}
          </div>
          <div className="flex flex-col gap-0.5">
            {PALETTES.map((p) => {
              const isSelected = paletteTheme === p.id;
              return (
                <button
                  key={`vert-${p.id}`}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setPaletteTheme(p.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors text-left ${
                    isSelected
                      ? 'bg-stone-100 text-stone-900 font-semibold'
                      : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${p.dot}`} />
                    <span className="truncate">{t(p.labelEn, p.labelEl)}</span>
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-stone-900 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { isDemoMode, toggleDemoMode, user, profile } = useAuth();
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useUIStore((s) => s.setSidebarCollapsed);
  const mobileSidebarOpen = useUIStore((s) => s.mobileSidebarOpen);
  const setMobileSidebarOpen = useUIStore((s) => s.setMobileSidebarOpen);
  const toggleMobileSidebar = useUIStore((s) => s.toggleMobileSidebar);

  const paletteTheme = useUIStore((s) => s.paletteTheme);
  const setPaletteTheme = useUIStore((s) => s.setPaletteTheme);

  const navigate = useNavigate();
  const location = useLocation();
  useLanguage();
  const t = useT();
  const currentPage = pageContext(location.pathname);
  const onAssistantPage = location.pathname.replace(/\/+$/, '') === '/assistant';
  const onMessagesPage = /^\/messages(?:\/|$)/.test(location.pathname);

  const [sidebarOpenedBySwipe, setSidebarOpenedBySwipe] = useState(false);
  const [rightEdgeActive, setRightEdgeActive] = useState(false);
  const stripPointerRef = useRef<{ id: number; startX: number; startY: number } | null>(null);

  const openSidebarFromSwipe = () => {
    setRightEdgeActive(false);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(14);
      }
    } catch {
      // Vibration API is unavailable or blocked in this context.
    }
    setSidebarOpenedBySwipe(true);
    setMobileSidebarOpen(true);
  };

  // Reset swipe-open animation flag once the mobile drawer closes.
  useEffect(() => {
    if (!mobileSidebarOpen) {
      setSidebarOpenedBySwipe(false);
    }
  }, [mobileSidebarOpen]);

  // Mobile far-right-edge swipe gesture to open the navigation sidebar with haptic pulse (and swipe left to close it).
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const EDGE_ZONE_PX = 64;
    const TRIGGER_PX = 40;
    const FLICK_PX = 28;
    const FLICK_MAX_MS = 320;

    let gesture: { startX: number; startY: number; startedAt: number; mode: 'open' | 'close' } | null = null;

    const triggerOpen = () => {
      gesture = null;
      setRightEdgeActive(false);
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(14);
        }
      } catch {
        // Vibration API is unavailable or blocked in this context.
      }
      setSidebarOpenedBySwipe(true);
      setMobileSidebarOpen(true);
    };

    const hasActuallyScrollableHorizontalParent = (target: EventTarget | null): boolean => {
      let el = target instanceof HTMLElement ? target : null;
      while (el && el !== document.body) {
        const overflowX = window.getComputedStyle(el).overflowX;
        if (
          (overflowX === 'auto' || overflowX === 'scroll') &&
          el.scrollWidth > el.clientWidth + 4 &&
          el.scrollLeft + el.clientWidth < el.scrollWidth - 4
        ) {
          return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 1024 || e.touches.length !== 1) {
        gesture = null;
        setRightEdgeActive(false);
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;

      if (mobileSidebarOpen) {
        gesture = { startX: touch.clientX, startY: touch.clientY, startedAt: Date.now(), mode: 'close' };
        return;
      }

      const viewportWidth = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
      if (touch.clientX < viewportWidth - EDGE_ZONE_PX) {
        gesture = null;
        setRightEdgeActive(false);
        return;
      }

      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('[role="dialog"], input, textarea, select')) {
        gesture = null;
        setRightEdgeActive(false);
        return;
      }
      if (hasActuallyScrollableHorizontalParent(target)) {
        gesture = null;
        setRightEdgeActive(false);
        return;
      }

      setRightEdgeActive(true);
      gesture = { startX: touch.clientX, startY: touch.clientY, startedAt: Date.now(), mode: 'open' };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!gesture || e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (!touch) return;
      const dx = touch.clientX - gesture.startX;
      const dy = touch.clientY - gesture.startY;

      // Only abort for vertical scroll when vertical motion clearly dominates (tolerates natural thumb arc).
      if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx) * 1.4) {
        gesture = null;
        setRightEdgeActive(false);
        return;
      }

      if (gesture.mode === 'open') {
        if (dx > 18) {
          gesture = null;
          setRightEdgeActive(false);
          return;
        }
        if (dx <= -TRIGGER_PX && Math.abs(dx) > Math.abs(dy) * 1.1) {
          triggerOpen();
        }
      } else if (dx <= -48 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        gesture = null;
        setMobileSidebarOpen(false);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!gesture) return;
      const touch = e.changedTouches[0];
      if (touch) {
        const dx = touch.clientX - gesture.startX;
        const dy = touch.clientY - gesture.startY;
        const elapsed = Date.now() - gesture.startedAt;
        if (elapsed <= FLICK_MAX_MS && Math.abs(dx) > Math.abs(dy)) {
          if (gesture.mode === 'open' && dx <= -FLICK_PX) {
            triggerOpen();
            return;
          }
          if (gesture.mode === 'close' && dx <= -FLICK_PX) {
            setMobileSidebarOpen(false);
          }
        }
      }
      gesture = null;
      setRightEdgeActive(false);
    };

    const onTouchCancel = () => {
      gesture = null;
      setRightEdgeActive(false);
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [mobileSidebarOpen, setMobileSidebarOpen]);

  const isGuest = !user && !isDemoMode;
  // An investor follow-up that slipped is announced once (toast + Notifications).
  useFollowUpAlerts(!isGuest);
  const sidebarUser = {
    id: user?.uid || profile?.uid || (isGuest ? 'guest' : 'demo-user'),
    fullName:
      profile?.fullName ||
      user?.displayName ||
      (isGuest ? t('Guest', 'Επισκέπτης') : t('Demo User', 'Δοκιμαστικός χρήστης')),
    email: user?.email || (isGuest ? '' : 'demo@cofounderbay.com'),
    roles: profile?.roles || [UserRole.FOUNDER],
    avatarUrl:
      profile?.avatarUrl ||
      profile?.profile?.profilePhoto ||
      user?.photoURL ||
      '',
  };

  const exitButton = isDemoMode ? (
    <Tooltip
      content={t(
        'Demo — sample data, kept only in this browser',
        'Demo — δοκιμαστικά δεδομένα, μένουν μόνο σε αυτόν τον περιηγητή'
      )}
      side="bottom"
      delay={0}
    >
      <button
        type="button"
        data-ui="button"
        onClick={() => toggleDemoMode(false)}
        className="inline-flex min-h-9 items-center justify-center rounded-lg px-2 sm:px-2.5 text-xs sm:text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 shrink-0"
      >
        <Both en="Exit" el="Έξοδος" />
      </button>
    </Tooltip>
  ) : !user ? (
    <button
      type="button"
      data-ui="button"
      onClick={() => navigate('/login')}
      className="inline-flex min-h-11 items-center rounded-lg bg-stone-900 px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-white shrink-0"
    >
      <Both en="Sign in" el="Είσοδος" />
    </button>
  ) : null;

  /*
   * The top bar carries search, the assistant, preferences and session. The whole
   * bar uses the palette accent already used by primary buttons.
   */
  const studioChrome = (
    <div
      role="group"
      aria-label={t('Search, assistant and preferences', 'Αναζήτηση, βοηθός και προτιμήσεις')}
      className="flex items-center gap-0.5 sm:gap-1 shrink-0"
    >
      <button
        type="button"
        data-ui="button"
        onClick={() => window.dispatchEvent(new CustomEvent('OPEN_COMMAND_PALETTE'))}
        aria-label={t('Search pages, people and tools', 'Αναζήτηση σελίδων, ατόμων και εργαλείων')}
        title={t('Search (Ctrl K)', 'Αναζήτηση (Ctrl K)')}
        className="inline-flex min-h-9 items-center justify-center rounded-lg px-2 text-stone-700 hover:bg-stone-100 hover:text-stone-900 transition-colors"
      >
        <Search className="w-4 h-4" />
      </button>

      <button
        type="button"
        data-ui="button"
        data-chrome="ai"
        onClick={() => openAssistant()}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 sm:px-2.5 text-xs font-semibold text-stone-900 hover:bg-stone-200/80 transition-colors"
        title={t('Open Studio AI Co-Pilot', 'Άνοιγμα Studio AI Co-Pilot')}
      >
        <span className="hidden min-[380px]:inline">AI</span>
        <span className="hidden sm:inline">Co-Pilot</span>
      </button>
      <ThemePalettePicker paletteTheme={paletteTheme} setPaletteTheme={setPaletteTheme} />
      <LanguageToggle />
    </div>
  );

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-stone-50 selection:bg-stone-900 selection:text-white lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[110] focus:px-4 focus:py-2 focus:bg-stone-900 focus:text-white focus:rounded-lg focus:text-xs focus:font-medium"
      >
        {t('Skip to content', 'Μετάβαση στο περιεχόμενο')}
      </a>
      <header className="theme-chrome-frame z-[80] flex min-h-[3.395rem] shrink-0 items-center justify-between gap-1.5 border-b px-2.5 sm:px-3 py-1.5 lg:hidden">
        {/* With the bottom tab bar on screen its "Menu" opens the navigation, so the
            header shows where you are instead of a second menu button. */}
        {isGuest || onAssistantPage ? (
          <button
            type="button"
            data-ui="button"
            onClick={toggleMobileSidebar}
            aria-label={t('Menu', 'Μενού')}
            aria-expanded={mobileSidebarOpen}
            aria-controls="primary-navigation"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-900"
          >
            <Menu className="w-5 h-5" />
          </button>
        ) : (
          <span className="theme-chrome-chip inline-flex min-w-0 max-w-[46%] items-center truncate px-1 py-0.5 text-xs sm:text-sm font-semibold tracking-tight">
            {t(currentPage.en, currentPage.el)}
          </span>
        )}
        <div className="flex items-center justify-end gap-0.5 sm:gap-1 min-w-0">
          {studioChrome}
          {exitButton}
        </div>
      </header>
      <div className="flex min-h-0 min-w-0 flex-1">
        <SaveSafetyGuard />
        {/* Share-link opens and the digest snapshot — only for someone with a studio (member or sample). */}
        {!isGuest && <OutreachWatcher />}
        <Sidebar
          user={sidebarUser}
          guest={isGuest}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          setMobileOpen={setMobileSidebarOpen}
          swipeOpened={sidebarOpenedBySwipe}
          onMenuToggle={toggleMobileSidebar}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="theme-chrome-frame studio-topbar hidden shrink-0 items-center justify-between gap-3 border-b px-6 lg:flex">
            <div className="flex items-center gap-2 text-xs min-w-0 text-white">
              <span className="font-semibold shrink-0 opacity-85">CoFounderBay Studio</span>
              <span className="opacity-50">·</span>
              <span className="theme-chrome-chip inline-flex items-center px-1 py-0.5 text-xs font-semibold shrink-0">
                {t(currentPage.en, currentPage.el)}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {studioChrome}
              {exitButton && (
                <>
                  <span aria-hidden="true" className="theme-chrome-rule h-5 w-px" />
                  {exitButton}
                </>
              )}
            </div>
          </div>
          <ProfileProgressBar />
          <main
            id="main-content"
            tabIndex={-1}
            className={`min-h-0 w-full min-w-0 max-w-full flex-1 overflow-x-hidden ${onMessagesPage ? 'overflow-y-hidden' : 'overflow-y-auto'} outline-none ${onAssistantPage ? 'pb-4' : ''}`}
          >
            {/* The scroll box itself is not a flex column: padding on a flex scroller
                never becomes scroll height, so the last card stayed under the tab bar.
                This inner column keeps messages filling the screen, and the spacer is
                real content that clears the bar and the assistant button. */}
            <div className={`flex min-w-0 flex-col ${onMessagesPage ? 'h-full' : 'min-h-full'}`}>
              <RouteErrorBoundary>
                {/* Pages load as their own chunks; the frame (sidebar, header, assistant) stays put meanwhile. */}
                <Suspense
                  fallback={
                    <div className="min-h-[50vh] flex items-center justify-center" role="status" aria-live="polite">
                      <div className="w-7 h-7 border-[3px] border-stone-200 border-t-stone-900 rounded-full animate-spin" aria-hidden="true" />
                      <span className="sr-only">{t('Loading page', 'Φόρτωση σελίδας')}</span>
                    </div>
                  }
                >
                  <Outlet />
                </Suspense>
              </RouteErrorBoundary>
              {!onAssistantPage && (
                <div
                  aria-hidden="true"
                  data-scroll-clearance=""
                  className="shrink-0 lg:hidden"
                  style={{
                    height: onMessagesPage
                      ? 'var(--bottom-nav-offset, 0px)'
                      : 'calc(var(--bottom-nav-offset, 0px) + 5.5rem)',
                  }}
                />
              )}
            </div>
          </main>
        </div>
      </div>
      {/* Interactive far-right edge touch strip & faint pulsing vertical indicator */}
      {!mobileSidebarOpen && (
        <div
          aria-hidden="true"
          data-ui="swipe-edge-hint"
          onPointerDown={(e) => {
            if (e.pointerType === 'touch') return;
            stripPointerRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY };
            setRightEdgeActive(true);
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            const p = stripPointerRef.current;
            if (!p || p.id !== e.pointerId) return;
            const dx = e.clientX - p.startX;
            const dy = e.clientY - p.startY;
            if (dx <= -36 && Math.abs(dx) > Math.abs(dy)) {
              stripPointerRef.current = null;
              openSidebarFromSwipe();
            }
          }}
          onPointerUp={() => {
            stripPointerRef.current = null;
            setRightEdgeActive(false);
          }}
          onPointerCancel={() => {
            stripPointerRef.current = null;
            setRightEdgeActive(false);
          }}
          className="fixed right-0 top-16 bottom-36 w-6 z-[45] flex items-center justify-end pr-0.5 touch-pan-y select-none lg:hidden"
        >
          <motion.span
            initial={{ opacity: 0.14, scaleY: 0.9 }}
            animate={
              rightEdgeActive
                ? { opacity: 0.72, scaleY: 1.18, x: -3 }
                : { opacity: [0.16, 0.52, 0.2, 0.46, 0.22], scaleY: [0.94, 1.08, 0.98, 1.04, 1], x: 0 }
            }
            transition={
              rightEdgeActive
                ? { duration: 0.15, ease: 'easeOut' }
                : { duration: 2.8, times: [0, 0.25, 0.5, 0.75, 1], ease: 'easeInOut' }
            }
            className="pointer-events-none block h-14 w-[3px] rounded-full bg-stone-500/75"
          />
        </div>
      )}
      {/* Phones and tablets: the four main places and the menu, within thumb reach. */}
      {!isGuest && <MobileTabBar />}
      {/* The full-page AI Studio hosts the same conversation inline. */}
      {!onAssistantPage && (
        <OptionalWidgetBoundary resetKey={location.pathname}>
          <Suspense fallback={null}>
            <ChatWidget />
          </Suspense>
        </OptionalWidgetBoundary>
      )}
    </div>
  );
}
