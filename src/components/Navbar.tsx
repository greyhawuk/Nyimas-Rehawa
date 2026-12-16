import { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  Bell,
  BookOpen,
  Home,
  Menu,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import type { PageRoute, UserRole } from '../types/library';
import {
  canContributeWorks,
  canManageSystem,
  getDefaultDashboardRoute,
} from '../utils/catalogLogic';
import { MelioremaLogo } from './MelioremaLogo';

interface NavbarProps {
  currentRoute: PageRoute;
  role: UserRole;
  displayName?: string;
  unreadNotifications: number;
  onNavigate: (route: PageRoute) => void;
  onSearchCatalog: (query: string) => void;
  onLogout: () => Promise<void>;
}

const PRIMARY_NAV: { label: string; route: PageRoute; icon: typeof Home }[] = [
  { label: 'Beranda', route: 'beranda', icon: Home },
  { label: 'Katalog', route: 'katalog', icon: BookOpen },
  { label: 'Tentang Kami', route: 'tentang', icon: Users },
];

export function Navbar({
  currentRoute,
  role,
  displayName,
  unreadNotifications,
  onNavigate,
  onSearchCatalog,
  onLogout,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const { preferences, openAccessibilityCenter } = useAccessibility();
  const isAuthenticated = role !== 'guest';

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const timer = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => window.clearTimeout(timer);
    }
  }, [searchOpen]);

  const handleNav = (route: PageRoute) => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onNavigate(route);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchText.trim();
    setMobileMenuOpen(false);
    setSearchOpen(false);
    onSearchCatalog(cleaned);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#DCE3D7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[74px] flex items-center justify-between gap-3 lg:gap-6">
        {/* Zone 1: Redesigned SVG Brand Logo */}
        <button
          type="button"
          onClick={() => handleNav('beranda')}
          aria-label="Beranda Perpustakaan Meliorema"
          className="flex items-center shrink-0 rounded-xl py-1 pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#285442] cursor-pointer"
        >
          <MelioremaLogo variant="light" />
        </button>

        {/* Zone 2: Clean Pill Navigation Links */}
        <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-2">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isCatalogGroup =
              item.route === 'katalog' &&
              (currentRoute === 'katalog' ||
                currentRoute === 'e-novel' ||
                currentRoute === 'meta-pop' ||
                currentRoute === 'komik' ||
                currentRoute === 'detail-buku');
            const active = currentRoute === item.route || isCatalogGroup;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#285442] text-white'
                    : 'text-[#1D352B] hover:bg-[#EEF3EB] hover:text-[#285442]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Accessibility + Search + Auth / Member Access */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 relative">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setAccountMenuOpen(false);
              openAccessibilityCenter();
            }}
            aria-label={
              preferences.enabled
                ? 'Pusat Aksesibilitas (Aktif)'
                : 'Buka Pusat Aksesibilitas'
            }
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              preferences.enabled
                ? 'bg-[#EEF3EB] border-[#285442] text-[#1D352B]'
                : 'bg-white border-[#C8D6C1] text-[#1D352B] hover:bg-[#EEF3EB] hover:border-[#285442]'
            }`}
          >
            <Accessibility className="w-4 h-4 text-[#48246A] shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Aksesibilitas</span>
          </button>

          <button
            type="button"
            aria-label={searchOpen ? 'Tutup kolom pencarian' : 'Cari koleksi buku'}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((prev) => !prev)}
            className={`p-2.5 rounded-full border transition-colors cursor-pointer ${
              searchOpen
                ? 'bg-[#EEF3EB] border-[#285442] text-[#285442]'
                : 'bg-white border-[#DCE3D7] text-[#1D352B] hover:bg-[#EEF3EB]'
            }`}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>

          {isAuthenticated && (
            <button
              type="button"
              aria-label={
                unreadNotifications > 0
                  ? `Pusat Notifikasi, ${unreadNotifications} belum dibaca`
                  : 'Pusat Notifikasi'
              }
              onClick={() => handleNav('notifications')}
              className={`relative p-2.5 rounded-full border transition-colors cursor-pointer ${
                currentRoute === 'notifications'
                  ? 'bg-[#EEF3EB] border-[#285442] text-[#285442]'
                  : 'bg-white border-[#DCE3D7] text-[#285442] hover:bg-[#EEF3EB]'
              }`}
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#D9A441] text-[#1D352B] text-[10px] font-mono font-bold rounded-full flex items-center justify-center tabular-nums">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>
          )}

          {!isAuthenticated ? (
            <button
              type="button"
              onClick={() => handleNav('auth')}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium bg-[#48246A] text-white rounded-full hover:bg-[#3A1C56] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>Masuk</span>
            </button>
          ) : (
            <div className="hidden sm:block relative">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-[#48246A] text-white rounded-full hover:bg-[#3A1C56] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[140px]">
                  {displayName || 'Ruang Anggota'}
                </span>
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-white border border-[#DCE3D7] rounded-2xl py-2 shadow-lg z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#DCE3D7]">
                    <p className="text-xs text-[#496356]">
                      Peran:{' '}
                      {role === 'owner'
                        ? 'Owner'
                        : role === 'member_author'
                        ? 'Member Author'
                        : 'Member'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav(getDefaultDashboardRoute(role))}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#1D352B] hover:bg-[#F6F3EA] cursor-pointer"
                  >
                    Dashboard Anggota
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('dashboard-member')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#1D352B] hover:bg-[#F6F3EA] cursor-pointer"
                  >
                    Profil & Pengaturan Akun
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('my-library')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#1D352B] hover:bg-[#F6F3EA] cursor-pointer"
                  >
                    My Library
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('reading-history')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#1D352B] hover:bg-[#F6F3EA] cursor-pointer"
                  >
                    Reading History
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('reading-recap')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#1D352B] hover:bg-[#F6F3EA] cursor-pointer"
                  >
                    Reading Recap
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('notifications')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#1D352B] hover:bg-[#F6F3EA] flex items-center justify-between cursor-pointer"
                  >
                    <span>Notification Center</span>
                    {unreadNotifications > 0 && (
                      <span className="text-xs font-mono tabular-nums text-[#285442] font-semibold">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>
                  {canContributeWorks(role) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav('dashboard-author')}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#48246A] font-medium hover:bg-[#F6F3EA] cursor-pointer"
                    >
                      Dashboard Member Author
                    </button>
                  )}
                  {canManageSystem(role) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav('dashboard-owner')}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#8F6314] font-medium hover:bg-[#F6F3EA] cursor-pointer"
                    >
                      Dashboard Owner
                    </button>
                  )}
                  <div className="border-t border-[#DCE3D7] mt-1 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setAccountMenuOpen(false);
                        await onLogout();
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#9B2C2C] hover:bg-[#F6F3EA] cursor-pointer"
                    >
                      Keluar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2.5 text-[#1D352B] hover:bg-[#F6F3EA] rounded-full transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#DCE3D7] bg-[#F6F3EA] px-4 sm:px-6 py-3">
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-3xl mx-auto flex items-center gap-2"
          >
            <label htmlFor="navbar-quick-search" className="sr-only">
              Cari judul buku, penulis, atau genre
            </label>
            <input
              ref={searchInputRef}
              id="navbar-quick-search"
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari judul buku, penulis, kategori, atau genre..."
              className="flex-1 px-4 py-2.5 bg-white border border-[#C8D6C1] rounded-full text-sm text-[#1D352B] placeholder:text-[#657D70] focus:outline-none focus:border-[#285442]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#285442] text-white text-sm font-medium rounded-full hover:bg-[#1E4032] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cari Koleksi
            </button>
            <button
              type="button"
              aria-label="Tutup pencarian"
              onClick={() => setSearchOpen(false)}
              className="p-2 text-[#496356] hover:text-[#1D352B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#DCE3D7] bg-white px-5 py-4 space-y-3">
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`flex items-center gap-2.5 w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                    active
                      ? 'bg-[#285442] text-white'
                      : 'text-[#1D352B] hover:bg-[#EEF3EB]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#DCE3D7] space-y-1">
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className="w-full py-2.5 px-4 bg-[#48246A] text-white text-sm font-medium rounded-full hover:bg-[#3A1C56] cursor-pointer"
              >
                Masuk
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav(getDefaultDashboardRoute(role))}
                  className="block w-full text-left py-2 text-sm font-medium text-[#285442] cursor-pointer"
                >
                  Dashboard ({displayName || 'Anggota'})
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('my-library')}
                  className="block w-full text-left py-2 text-sm text-[#496356] cursor-pointer"
                >
                  My Library
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('reading-history')}
                  className="block w-full text-left py-2 text-sm text-[#496356] cursor-pointer"
                >
                  Reading History & Recap
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('notifications')}
                  className="block w-full text-left py-2 text-sm text-[#496356] cursor-pointer"
                >
                  Notification Center ({unreadNotifications})
                </button>
                {canContributeWorks(role) && (
                  <button
                    type="button"
                    onClick={() => handleNav('dashboard-author')}
                    className="block w-full text-left py-2 text-sm text-[#48246A] cursor-pointer"
                  >
                    Dashboard Member Author
                  </button>
                )}
                {canManageSystem(role) && (
                  <button
                    type="button"
                    onClick={() => handleNav('dashboard-owner')}
                    className="block w-full text-left py-2 text-sm text-[#8F6314] cursor-pointer"
                  >
                    Dashboard Owner
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await onLogout();
                  }}
                  className="block w-full text-left py-2 text-sm text-[#9B2C2C] cursor-pointer"
                >
                  Keluar
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
