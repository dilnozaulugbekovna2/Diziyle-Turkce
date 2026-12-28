import React from 'react';
import { BookOpen, Home } from 'lucide-react';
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
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090b12]/90 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group cursor-pointer"
        >
          <span className="w-8 h-8 rounded-md bg-[#9b1d3a] flex items-center justify-center font-display text-sm font-bold text-[#f3f0ea] group-hover:bg-[#b52346] transition-colors">
            DT
          </span>
          <span className="font-display text-lg tracking-wide text-[#f3f0ea]">
            DİZİYLE <span className="text-[#d4a259]">TÜRKÇE</span>
          </span>
        </button>

        <nav className="flex items-center gap-1.5">
          <button
            onClick={() => onNavigate('home')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              route === 'home' || route === 'watch'
                ? 'bg-white/[0.1] text-[#f3f0ea]'
                : 'text-[#9da6b8] hover:text-[#f3f0ea] hover:bg-white/[0.06]'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            {uiLang === 'uz' ? 'Bosh sahifa' : 'Ana sayfa'}
          </button>

          <button
            onClick={() => onNavigate('vocabulary')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              route === 'vocabulary'
                ? 'bg-white/[0.1] text-[#f3f0ea]'
                : 'text-[#9da6b8] hover:text-[#f3f0ea] hover:bg-white/[0.06]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{uiLang === 'uz' ? 'Lug‘at' : 'Sözlük'}</span>
            {vocabCount > 0 && (
              <span className="font-mono text-xs text-[#d4a259] tabular-nums">({vocabCount})</span>
            )}
          </button>

          <button
            onClick={onToggleLang}
            className="ml-1 px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold text-[#d4a259] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={uiLang === 'uz' ? 'Tilni o‘zgartirish' : 'Dili değiştir'}
          >
            {uiLang.toUpperCase()}
          </button>
        </nav>
      </div>
    </header>
  );
};
