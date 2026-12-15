import { useState } from 'react';
import { Bell, Menu, Search, User, X } from 'lucide-react';
import type { PageRoute, UserRole } from '../types/library';
import {
  canContributeWorks,
  canManageSystem,
  getDefaultDashboardRoute,
} from '../utils/catalogLogic';

interface NavbarProps {
  currentRoute: PageRoute;
  role: UserRole;
  displayName?: string;
  unreadNotifications: number;
  initialSearch?: string;
  onNavigate: (route: PageRoute) => void;
  onSearch: (query: string) => void;
  onLogout: () => Promise<void>;
}

const PRIMARY_NAV: { label: string; route: PageRoute }[] = [
  { label: 'Beranda', route: 'beranda' },
  { label: 'Katalog', route: 'katalog' },
  { label: 'Tentang Kami', route: 'tentang' },
];

export function Navbar({
  currentRoute,
  role,
  displayName,
  unreadNotifications,
  initialSearch = '',
  onNavigate,
  onSearch,
  onLogout,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState(initialSearch);

  const isAuthenticated = role !== 'guest';

  const handleNav = (route: PageRoute) => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onNavigate(route);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onSearch(searchValue.trim());
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5D9EC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[76px] flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Official Horizontal Logo */}
        <button
          type="button"
          onClick={() => handleNav('beranda')}
          aria-label="Beranda Perpustakaan Meliorema"
          className="flex items-center shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#48246A] cursor-pointer"
        >
          <img
            src="/assets/aistudio/meliorema-logo-horizontal_cc59f16c.png"
            alt="Perpustakaan Meliorema"
            className="h-11 sm:h-14 w-auto object-contain"
          />
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-7">
          {PRIMARY_NAV.map((item) => {
            const isCatalogGroup =
              item.route === 'katalog' &&
              (currentRoute === 'katalog' ||
                currentRoute === 'e-novel' ||
                currentRoute === 'meta-pop' ||
                currentRoute === 'komik');
            const active = currentRoute === item.route || isCatalogGroup;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#48246A] border-[#48246A]'
                    : 'text-[#5E4D6E] border-transparent hover:text-[#48246A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search + Profile/Login Action */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 relative">
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="hidden md:flex items-center relative w-52 lg:w-64"
          >
            <label htmlFor="navbar-search-input" className="sr-only">
              Cari judul atau penulis buku
            </label>
            <input
              id="navbar-search-input"
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Cari buku atau penulis..."
              className="w-full pl-3.5 pr-9 py-2 bg-[#F8F3F0] border border-[#E5D9EC] rounded-xl text-sm text-[#2A173B] placeholder:text-[#7F6E91] focus:outline-none focus:border-[#48246A] focus:bg-white transition-colors"
            />
            <button
              type="submit"
              aria-label="Cari di katalog"
              className="absolute right-2.5 text-[#655576] hover:text-[#48246A] p-1 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {isAuthenticated && (
            <button
              type="button"
              aria-label={
                unreadNotifications > 0
                  ? `Pusat Notifikasi, ${unreadNotifications} belum dibaca`
                  : 'Pusat Notifikasi'
              }
              onClick={() => handleNav('notifications')}
              className={`relative p-2.5 rounded-xl border transition-colors cursor-pointer ${
                currentRoute === 'notifications'
                  ? 'bg-[#F3EBF8] border-[#48246A] text-[#48246A]'
                  : 'bg-[#F8F3F0] border-[#E5D9EC] text-[#48246A] hover:bg-[#F3EBF8]'
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#D9A441] text-[#2A173B] text-[10px] font-mono font-semibold rounded-full flex items-center justify-center tabular-nums">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>
          )}

          {!isAuthenticated ? (
            <button
              type="button"
              onClick={() => handleNav('auth')}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#48246A] text-white rounded-xl hover:bg-[#371A53] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4" />
              Masuk
            </button>
          ) : (
            <div className="hidden sm:block relative">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#48246A] text-white rounded-xl hover:bg-[#371A53] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-[140px]">
                  {displayName || 'Ruang Anggota'}
                </span>
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-white border border-[#E5D9EC] rounded-2xl py-2 shadow-lg z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#E5D9EC]">
                    <p className="text-xs text-[#655576]">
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
                    className="w-full text-left px-4 py-2.5 text-sm text-[#2A173B] hover:bg-[#F8F3F0] cursor-pointer"
                  >
                    Dashboard Anggota
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('dashboard-member')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#2A173B] hover:bg-[#F8F3F0] cursor-pointer"
                  >
                    Profil & Pengaturan Akun
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('my-library')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#2A173B] hover:bg-[#F8F3F0] cursor-pointer"
                  >
                    My Library
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('reading-history')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#2A173B] hover:bg-[#F8F3F0] cursor-pointer"
                  >
                    Reading History
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('reading-recap')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#2A173B] hover:bg-[#F8F3F0] cursor-pointer"
                  >
                    Reading Recap
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('notifications')}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#2A173B] hover:bg-[#F8F3F0] flex items-center justify-between cursor-pointer"
                  >
                    <span>Notification Center</span>
                    {unreadNotifications > 0 && (
                      <span className="text-xs font-mono tabular-nums text-[#48246A] font-semibold">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>
                  {canContributeWorks(role) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav('dashboard-author')}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#48246A] font-medium hover:bg-[#F8F3F0] cursor-pointer"
                    >
                      Dashboard Member Author
                    </button>
                  )}
                  {canManageSystem(role) && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav('dashboard-owner')}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#8F6314] font-medium hover:bg-[#F8F3F0] cursor-pointer"
                    >
                      Dashboard Owner
                    </button>
                  )}
                  <div className="border-t border-[#E5D9EC] mt-1 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setAccountMenuOpen(false);
                        await onLogout();
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#9B2C2C] hover:bg-[#F8F3F0] cursor-pointer"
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
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2.5 text-[#2A173B] hover:bg-[#F8F3F0] rounded-xl transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E5D9EC] bg-white px-6 py-4 space-y-3">
          <form onSubmit={handleSearchSubmit} role="search" className="relative md:hidden">
            <label htmlFor="mobile-navbar-search" className="sr-only">
              Cari buku di perpustakaan
            </label>
            <input
              id="mobile-navbar-search"
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Cari buku atau penulis..."
              className="w-full pl-3.5 pr-10 py-2.5 bg-[#F8F3F0] border border-[#E5D9EC] rounded-xl text-sm text-[#2A173B] placeholder:text-[#7F6E91] focus:outline-none focus:border-[#48246A]"
            />
            <button
              type="submit"
              aria-label="Cari"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#655576] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`block w-full text-left py-2.5 text-sm font-medium cursor-pointer ${
                  currentRoute === item.route ? 'text-[#48246A]' : 'text-[#5E4D6E]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E5D9EC] space-y-1">
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className="w-full py-2.5 px-4 bg-[#48246A] text-white text-sm font-medium rounded-xl hover:bg-[#371A53] cursor-pointer"
              >
                Masuk
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav(getDefaultDashboardRoute(role))}
                  className="block w-full text-left py-2 text-sm font-medium text-[#48246A] cursor-pointer"
                >
                  Dashboard ({displayName || 'Anggota'})
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('my-library')}
                  className="block w-full text-left py-2 text-sm text-[#5E4D6E] cursor-pointer"
                >
                  My Library
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('reading-history')}
                  className="block w-full text-left py-2 text-sm text-[#5E4D6E] cursor-pointer"
                >
                  Reading History & Recap
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('notifications')}
                  className="block w-full text-left py-2 text-sm text-[#5E4D6E] cursor-pointer"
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
