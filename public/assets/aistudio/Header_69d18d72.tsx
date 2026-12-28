import { useState } from 'react';
import { Bell, ChevronDown, LogOut, Menu, Search, Shield, User, X } from 'lucide-react';
import type { RouteKey, UiLang, UserProfile } from '../types';

interface HeaderProps {
  route: RouteKey;
  onNavigate: (r: RouteKey) => void;
  onOpenSearch: () => void;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  uiLang: UiLang;
  onToggleLang: () => void;
  dueReviewCount: number;
}

const NAV_ITEMS: Array<{ key: RouteKey; uz: string; tr: string }> = [
  { key: 'home', uz: 'Bosh sahifa', tr: 'Ana Sayfa' },
  { key: 'series', uz: 'Seriallar', tr: 'Diziler' },
  { key: 'movies', uz: 'Filmlar', tr: 'Filmler' },
  { key: 'levels', uz: 'Darajalar', tr: 'Seviyeler' },
  { key: 'exercises', uz: 'Mashqlar', tr: 'Alıştırmalar' },
  { key: 'vocabulary', uz: 'Lug‘atim', tr: 'Sözlüğüm' },
  { key: 'results', uz: 'Natijalarim', tr: 'Sonuçlarım' },
];

export function Header({
  route,
  onNavigate,
  onOpenSearch,
  userProfile,
  isAdmin,
  onSignIn,
  onSignOut,
  uiLang,
  onToggleLang,
  dueReviewCount,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleNav = (r: RouteKey) => {
    onNavigate(r);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#090b12]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto h-16 px-4 md:px-8 flex items-center justify-between gap-4">
        {/* Brand Zone */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg md:text-xl font-bold tracking-tight text-[#f3f0ea] whitespace-nowrap shrink-0 hover:text-[#d4a259] transition-colors"
        >
          DİZİYLE TÜRKÇE
        </button>

        {/* Primary Navigation Links */}
        <nav className="hidden xl:flex items-center gap-5 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const active = route === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#f3f0ea]' : 'text-[#9da6b8] hover:text-[#f3f0ea]'
                }`}
              >
                {uiLang === 'uz' ? item.uz : item.tr}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#9b1d3a]" />
                )}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                route === 'admin' ? 'text-[#d4a259]' : 'text-[#d4a259]/80 hover:text-[#d4a259]'
              }`}
            >
              Admin
            </button>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Qidirish"
            className="p-2 rounded-lg text-[#9da6b8] hover:text-[#f3f0ea] hover:bg-white/5 transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#9da6b8] hover:text-[#f3f0ea] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
            title="Interfeys tili"
          >
            {uiLang === 'uz' ? 'UZ / TR' : 'TR / UZ'}
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              aria-label="Bildirishnomalar"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileMenuOpen(false);
              }}
              className="relative p-2 rounded-lg text-[#9da6b8] hover:text-[#f3f0ea] hover:bg-white/5 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {dueReviewCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#9b1d3a] text-[10px] font-semibold text-white flex items-center justify-center tabular-nums">
                  {dueReviewCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-[#141a29] border border-white/10 rounded-xl shadow-2xl p-4 z-50">
                <p className="text-xs font-semibold text-[#f3f0ea] mb-2">Bildirishnomalar</p>
                {dueReviewCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      handleNav('vocabulary');
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-[#1b2336] hover:bg-[#232d45] transition-colors text-xs text-[#f3f0ea]"
                  >
                    Lug‘atingizda takrorlash uchun {dueReviewCount} ta so‘z kutmoqda.
                  </button>
                ) : (
                  <p className="text-xs text-[#9da6b8]">Hozircha yangi xabar yo‘q. Darslarni davom ettiring!</p>
                )}
              </div>
            )}
          </div>

          {/* Profile / Sign In */}
          {userProfile ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-[#f3f0ea] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="w-6 h-6 rounded-md bg-[#9b1d3a] flex items-center justify-center text-[11px] font-bold">
                  {userProfile.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate">{userProfile.displayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9da6b8]" />
              </button>
              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-[#141a29] border border-white/10 rounded-xl shadow-2xl p-2 z-50">
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <p className="text-xs font-semibold text-[#f3f0ea] truncate">{userProfile.displayName}</p>
                    <p className="text-[11px] text-[#9da6b8] truncate">
                      {userProfile.level} · {userProfile.totalPoints} ball
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNav('profile')}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#f3f0ea] hover:bg-white/5"
                  >
                    <User className="w-3.5 h-3.5" /> Profil
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('vocabulary')}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#f3f0ea] hover:bg-white/5"
                  >
                    Mening lug‘atim
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#d4a259] hover:bg-white/5"
                    >
                      <Shield className="w-3.5 h-3.5" /> Admin panel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-400 hover:bg-white/5 mt-1 border-t border-white/10 pt-2"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Chiqish
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Kirish
            </button>
          )}

          {/* Mobile Drawer Toggle */}
          <button
            type="button"
            aria-label="Menyu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="xl:hidden p-2 rounded-lg text-[#9da6b8] hover:text-[#f3f0ea] hover:bg-white/5"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-white/10 bg-[#0e1320] px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNav(item.key)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                route === item.key ? 'bg-[#9b1d3a]/20 text-[#f3f0ea]' : 'text-[#9da6b8] hover:bg-white/5'
              }`}
            >
              {uiLang === 'uz' ? item.uz : item.tr}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav('profile')}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#9da6b8] hover:bg-white/5"
          >
            Profil
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#d4a259] hover:bg-white/5"
            >
              Admin panel
            </button>
          )}
        </div>
      )}
    </header>
  );
}
