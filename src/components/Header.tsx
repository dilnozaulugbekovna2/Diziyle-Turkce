import React, { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Home, Layers, Menu, X } from 'lucide-react';
import type { RouteKey, UiLang } from '../types';

interface HeaderProps {
  route: RouteKey;
  uiLang: UiLang;
  vocabCount: number;
  onNavigate: (r: RouteKey) => void;
  onToggleLang: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  uiLang,
  vocabCount,
  onNavigate,
  onToggleLang,
}) => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [route]);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
      const next = scrollable > 20 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      setScrollProgress(next);
    };
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [route]);

  const navItems: Array<{
    key: RouteKey;
    active: boolean;
    label: string;
    icon: React.ReactNode;
    extra?: React.ReactNode;
  }> = [
    {
      key: 'home',
      active: route === 'home',
      label: uiLang === 'uz' ? 'Bosh sahifa' : 'Ana sayfa',
      icon: <Home className="w-4 h-4 sm:w-3.5 sm:h-3.5" />,
    },
    {
      key: 'levels',
      active: route === 'levels' || route === 'watch',
      label: uiLang === 'uz' ? 'Darajalar' : 'Seviyeler',
      icon: <Layers className="w-4 h-4 sm:w-3.5 sm:h-3.5" />,
    },
    {
      key: 'vocabulary',
      active: route === 'vocabulary',
      label: uiLang === 'uz' ? 'Lug‘at' : 'Sözlük',
      icon: <BookOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5" />,
      extra:
        vocabCount > 0 ? (
          <span className="font-mono text-[11px] text-[#e6bd6b] tabular-nums">({vocabCount})</span>
        ) : undefined,
    },
    {
      key: 'stats',
      active: route === 'stats',
      label: uiLang === 'uz' ? 'Statistika' : 'İstatistik',
      icon: <BarChart3 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />,
    },
  ];

  const handleNavClick = (key: RouteKey) => {
    setMobileMenuOpen(false);
    onNavigate(key);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.1] bg-[#071330]/94 backdrop-blur-xl shadow-[0_6px_30px_-10px_rgba(0,0,0,0.85)]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Signature crimson cinema wordmark anchor */}
        <button
          onClick={() => handleNavClick('home')}
          className="btn-sheen inline-flex items-center px-3 sm:px-4 py-2 rounded-sm bg-[#9b1d3a] hover:bg-[#be2549] active:scale-95 shadow-[0_0_24px_-6px_rgba(155,29,58,0.85)] shrink-0 whitespace-nowrap transition-all duration-200 cursor-pointer min-h-[38px]"
        >
          <span className="font-display text-[13px] sm:text-base font-bold tracking-[0.06em] text-[#f3f0ea]">
            DİZİYLE <span className="text-[#f5d88f]">TÜRKÇE</span>
          </span>
        </button>

        {/* Zone 2: Desktop / Tablet single-line typography nav */}
        <nav className="hidden sm:flex items-center gap-3.5 md:gap-6">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => handleNavClick(item.key)}
              className={`relative inline-flex items-center gap-1.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-200 active:scale-95 cursor-pointer group ${
                item.active ? 'text-[#f5d88f]' : 'text-[#c9d6eb] hover:text-[#f3f0ea]'
              }`}
            >
              <span className="inline-flex opacity-80 group-hover:scale-110 transition-transform duration-200">
                {item.icon}
              </span>
              <span>{item.label}</span>
              {item.extra}
              <span
                className={`absolute left-0 right-0 -bottom-[1px] h-[2px] bg-gradient-to-r from-[#e6bd6b] via-[#fff0c2] to-[#e6bd6b] transition-transform duration-300 origin-center ${
                  item.active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                }`}
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Language switcher + Mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onToggleLang}
            className="btn-sheen min-h-[38px] min-w-[42px] px-3 py-1.5 rounded-sm bg-[#163168]/80 hover:bg-[#20458f] active:scale-95 border border-white/15 hover:border-[#e6bd6b]/55 text-xs font-mono font-semibold text-[#f3f0ea] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            title={uiLang === 'uz' ? 'Tilni o‘zgartirish' : 'Dili değiştir'}
          >
            {uiLang.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Menyuni yopish' : 'Menyuni ochish'}
            aria-expanded={mobileMenuOpen}
            className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-sm bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#f3f0ea] active:scale-95 transition-all cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobil navigatsiya"
          className="animate-tab-in sm:hidden border-t border-white/[0.08] bg-[#061029]/98 backdrop-blur-xl px-3 py-2.5 space-y-1 shadow-2xl"
        >
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => handleNavClick(item.key)}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-md flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                item.active
                  ? 'bg-[#9b1d3a]/25 border border-[#e6bd6b]/40 text-[#f5d88f]'
                  : 'border border-transparent text-[#c9d6eb] hover:bg-white/[0.06] hover:text-[#f3f0ea]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.extra}
            </button>
          ))}
        </nav>
      )}

      {/* Subtle gold scroll progress hairline */}
      <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] overflow-hidden pointer-events-none">
        <div
          className="h-full w-full bg-gradient-to-r from-[#9b1d3a] via-[#e6bd6b] to-[#fff0c2] origin-left transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>
    </header>
  );
};
