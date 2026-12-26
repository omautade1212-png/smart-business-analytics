import { LogOut, Menu, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AppPage } from '../types/analytics';

interface NavbarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'upload', label: 'Upload Data' },
  { id: 'history', label: 'History' },
];

export function Navbar({ activePage, onNavigate, onSignOut }: NavbarProps) {
  const { user, displayName, loading: authLoading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<AppPage | null>(null);

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const handleSignOutClick = () => {
    setMobileOpen(false);
    onSignOut();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/85 bg-white/95 shadow-[0_1px_10px_rgba(15,23,42,0.03)]">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-6 lg:gap-8 px-6 py-3.5">
        {/* Zone 1: Brand logo + wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 text-left transition-colors hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 rounded-lg cursor-pointer"
        >
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-11-25_at_4.32.49_PM_c1e0a2e8.jpeg"
            alt="Smart Business Analytics logo"
            className="h-8 w-8 shrink-0 rounded-lg object-contain shadow-xs ring-1 ring-slate-200/80"
          />
          <span>Smart Business Analytics</span>
        </button>

        {/* Zone 2: 4 clean single-line text navigation links with shared Motion layout underline */}
        <nav
          aria-label="Primary Navigation"
          onMouseLeave={() => setHoveredId(null)}
          className="hidden md:flex items-center gap-2 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            const isHovered = hoveredId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                onMouseEnter={() => setHoveredId(item.id)}
                className={`relative px-3.5 py-2 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 rounded-lg ${
                  isActive
                    ? 'text-indigo-600 font-semibold'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {isHovered && !isActive && (
                  <motion.span
                    layoutId="nav-hover-surface"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-lg bg-indigo-50/75"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-x-3.5 -bottom-[15px] h-[2.5px] rounded-full bg-gradient-to-r from-indigo-600 to-indigo-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Auth controls / primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {!authLoading && user ? (
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <span
                title={user.email ?? displayName}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 whitespace-nowrap"
              >
                <User className="h-4 w-4 text-indigo-600 shrink-0" />
                <span className="max-w-[140px] truncate">{displayName}</span>
              </span>
              <button
                type="button"
                onClick={handleSignOutClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('login')}
                className={`px-2.5 py-2 text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 rounded-lg ${
                  activePage === 'login' || activePage === 'signup'
                    ? 'text-indigo-600'
                    : 'text-slate-700 hover:text-indigo-600'
                }`}
              >
                Sign In
              </button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => handleNav('upload')}
                className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.5)] hover:from-indigo-700 hover:to-indigo-600 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                Analyze My Business
              </motion.button>
            </div>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-slate-200 bg-white md:hidden"
          >
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-1.5 px-6 py-4">
              {NAV_ITEMS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              <div className="mt-2 border-t border-slate-100 pt-3">
                {!authLoading && user ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium text-slate-700">
                      <User className="h-4 w-4 text-indigo-600 shrink-0" />
                      <span className="truncate">{displayName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOutClick}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => handleNav('login')}
                      className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('upload')}
                      className="w-full rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2.5 text-center text-sm font-semibold text-white hover:from-indigo-700 hover:to-indigo-600 cursor-pointer"
                    >
                      Analyze My Business
                    </button>
                  </div>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
