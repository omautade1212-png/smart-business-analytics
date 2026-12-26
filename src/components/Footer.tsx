import { AppPage } from '../types/analytics';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-slate-200/85 bg-white/90">
      <div className="mx-auto max-w-[1240px] px-6 py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-11-25_at_4.32.49_PM_c1e0a2e8.jpeg"
                alt="Smart Business Analytics Platform logo"
                className="h-7 w-7 shrink-0 rounded-lg object-contain shadow-xs ring-1 ring-slate-200/80"
              />
              <p className="font-display text-base font-bold text-slate-950">
                Smart Business Analytics Platform
              </p>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Understand Your Numbers. Grow Your Business. Built for small business owners to turn
              everyday spreadsheets into clear financial and operational decisions.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              Spreadsheets are parsed locally in your browser, and analysis history stays private in
              browser storage.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="hover:text-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upload Data
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="hover:text-indigo-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              History
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
